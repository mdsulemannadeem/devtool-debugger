import { io } from "socket.io-client";

console.log("DevTools Debugger started");
const requestStore = new Map();

let attachedTabId = null;
let socket = null;
let performanceTimer = null;
let storageTimer = null;
let cookieTimer = null;
let lastPerformanceSnapshot = null;

// This executes in the inspected page. Same-document storage writes do not
// dispatch the browser `storage` event, so a compact queue is drained by CDP.
const STORAGE_OBSERVER_SOURCE = `
(() => {
  const queue = window.__DEVTOOLS_STORAGE_EVENTS__ || (window.__DEVTOOLS_STORAGE_EVENTS__ = []);
  const emit = (event) => queue.push({ ...event, timestamp: Date.now() });
  const entriesFor = (storage) => {
    const entries = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key !== null) entries.push({ key, value: storage.getItem(key) });
    }
    return entries;
  };
  const areaFor = (storage) => {
    try { return storage === window.localStorage ? "localStorage" : "sessionStorage"; }
    catch (_) { return "sessionStorage"; }
  };
  if (!window.__DEVTOOLS_STORAGE_OBSERVER_INSTALLED__) {
    window.__DEVTOOLS_STORAGE_OBSERVER_INSTALLED__ = true;
    ["setItem", "removeItem", "clear"].forEach((method) => {
      const nativeMethod = Storage.prototype[method];
      Storage.prototype[method] = function (...args) {
        const storageArea = areaFor(this);
        const key = method === "clear" ? null : String(args[0]);
        const oldValue = key === null ? null : this.getItem(key);
        const result = nativeMethod.apply(this, args);
        if (method === "setItem") emit({ operation: "set", storageArea, key, oldValue, value: String(args[1]) });
        if (method === "removeItem") emit({ operation: "remove", storageArea, key, oldValue, value: null });
        if (method === "clear") emit({ operation: "clear", storageArea, key: null, oldValue: null, value: null });
        return result;
      };
    });
  }
  try { emit({ operation: "snapshot", storageArea: "localStorage", entries: entriesFor(window.localStorage) }); } catch (_) {}
  try { emit({ operation: "snapshot", storageArea: "sessionStorage", entries: entriesFor(window.sessionStorage) }); } catch (_) {}
  window.__DEVTOOLS_STORAGE_DRAIN__ = () => queue.splice(0);
  return "Storage observer installed";
})()
`;

// ------------------------------------
// Connect to capture service
// ------------------------------------

function connectToCaptureService() {
  if (socket && socket.connected) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    let attempts = 0;
    let lastError = null;

    const attemptConnection = () => {
      attempts += 1;
      socket = io("http://localhost:8082", {
        transports: ["websocket"],
        reconnection: false,
        timeout: 3000,
      });

      socket.once("connect", () => {
        console.log("Connected to capture-svc:", socket.id);

        socket.emit("EXTENSION_CONNECTED", {
          message: "Extension connected successfully",
        });

        resolve();
      });

      socket.once("connect_error", (error) => {
        lastError = error;
        console.error(
          `capture-svc connection attempt ${attempts}/5 failed:`,
          error.message
        );
        socket.disconnect();

        if (attempts >= 5) {
          reject(lastError);
          return;
        }

        setTimeout(attemptConnection, 1000);
      });

      socket.on("disconnect", (reason) => {
        console.log("capture-svc disconnected:", reason);
      });
    };

    attemptConnection();
  });
}

// ------------------------------------
// Send captured event
// ------------------------------------

function sendToCaptureService(data) {
  if (!socket || !socket.connected) {
    console.warn("capture-svc is not connected");

    return;
  }

  socket.emit(data.type, data);
}

// ------------------------------------
// Attach debugger
// ------------------------------------

async function attachDebugger(tabId) {
  if (attachedTabId === tabId) {
    console.log(`Debugger already attached to tab ${tabId}`);

    return;
  }

  if (attachedTabId !== null) {
    console.log(`Debugger already attached to tab ${attachedTabId}`);

    return;
  }

  try {
    console.log(`Attaching debugger to tab ${tabId}...`);

    await chrome.debugger.attach(
      {
        tabId: tabId,
      },
      "1.3",
    );

    attachedTabId = tabId;

    console.log(`Debugger attached successfully to tab ${tabId}`);

    // ------------------------------------
    // Enable Network domain
    // ------------------------------------

    await chrome.debugger.sendCommand(
      {
        tabId: tabId,
      },
      "Network.enable",
    );

    console.log("Network domain enabled");

    await chrome.debugger.sendCommand(
      {
        tabId,
      },
      "Page.enable",
    );

    await chrome.debugger.sendCommand(
      {
        tabId,
      },
      "Page.addScriptToEvaluateOnNewDocument",
      {
        source: `
          (() => {
            window.__DEVTOOLS_PERF_METRICS__ = {
              lcp: null,
              inp: null,
              cls: 0
            };

            new PerformanceObserver((list) => {
              const entries = list.getEntries();
              const last = entries[entries.length - 1];

              if (last) {
                window.__DEVTOOLS_PERF_METRICS__.lcp = last.startTime;
              }
            }).observe({
              type: "largest-contentful-paint",
              buffered: true
            });

            new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                if (!entry.hadRecentInput) {
                  window.__DEVTOOLS_PERF_METRICS__.cls += entry.value;
                }
              }
            }).observe({
              type: "layout-shift",
              buffered: true
            });

            new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                if (entry.interactionId) {
                  window.__DEVTOOLS_PERF_METRICS__.inp = Math.max(
                    window.__DEVTOOLS_PERF_METRICS__.inp || 0,
                    entry.duration
                  );
                }
              }
            }).observe({
              type: "event",
              durationThreshold: 16,
              buffered: true
            });
          })();
        `,
      },
    );

    console.log("Performance observer registered for new documents");

    await chrome.debugger.sendCommand(
      { tabId },
      "Page.addScriptToEvaluateOnNewDocument",
      { source: STORAGE_OBSERVER_SOURCE },
    );

    // ------------------------------------
    // Enable Performance domain
    // ------------------------------------

    await chrome.debugger.sendCommand(
      {
        tabId: tabId,
      },
      "Performance.enable",
    );

    console.log("Performance domain enabled");

    await injectPerformanceObserver(tabId);

    if (performanceTimer) {
      clearInterval(performanceTimer);
    }

    performanceTimer = setInterval(() => {
      collectPerformanceMetrics(tabId);
    }, 3000);

    // ------------------------------------
    // Enable Log domain
    // ------------------------------------

    await chrome.debugger.sendCommand(
      {
        tabId: tabId,
      },
      "Log.enable",
    );

    console.log("Log domain enabled");

    // ------------------------------------
    // Enable Security domain
    // ------------------------------------

    await chrome.debugger.sendCommand(
      {
        tabId: tabId,
      },
      "Security.enable",
    ).catch((err) => console.warn("Security.enable failed:", err.message));

    console.log("Security domain enabled");

    // ------------------------------------
    // Enable Runtime domain
    // ------------------------------------

    await chrome.debugger.sendCommand(
      {
        tabId: tabId,
      },
      "Runtime.enable",
    );

    console.log("Runtime domain enabled");

    await installStorageObserver(tabId);

    if (storageTimer) clearInterval(storageTimer);
    storageTimer = setInterval(() => {
      collectStorageChanges(tabId);
    }, 750);

    await collectCookies(tabId);
    if (cookieTimer) clearInterval(cookieTimer);
    cookieTimer = setInterval(() => collectCookies(tabId), 5000);

    await chrome.debugger.sendCommand({ tabId }, "DOM.enable");
    await chrome.debugger.sendCommand({ tabId }, "Overlay.enable");
    await chrome.debugger.sendCommand(
      { tabId },
      "Overlay.setShowPaintRects",
      { result: true },
    );
    console.log("DOM and Overlay domains enabled; paint flashing is on");

    // ------------------------------------
    // Tell capture service
    // ------------------------------------

    sendToCaptureService({
      type: "DEBUGGER_ATTACHED",
      tabId: tabId,
    });
  } catch (error) {
    console.error("Debugger attach failed:", error.message);

    if (error.message && error.message.toLowerCase().includes("attached")) {
      console.warn("Debugger is already attached to this tab.");

      // CDP only permits one debugger client.  Do not pretend that this
      // extension owns the other client's session or send commands to it.
      sendToCaptureService({
        type: "DOM_DEBUGGER_ERROR",
        tabId,
        code: "ALREADY_ATTACHED",
        message: "Another DevTools instance is attached to this tab. Close it and retry.",
      });
      return;
    }

    if (attachedTabId === tabId) {
      await chrome.debugger.detach({ tabId }).catch(() => undefined);
      attachedTabId = null;
    }
    sendToCaptureService({
      type: "DOM_DEBUGGER_ERROR",
      tabId,
      code: "ATTACH_FAILED",
      message: error.message || "Could not initialise the debugger.",
    });
  }
}

// ------------------------------------
// Inject PerformanceObserver
// ------------------------------------
async function injectPerformanceObserver(tabId) {

    try {

        const result =
            await chrome.debugger.sendCommand(
                {
                    tabId
                },
                "Runtime.evaluate",
                {
                    expression: `
                        (() => {

                            window.__DEVTOOLS_PERF_METRICS__ = {
                                lcp: null,
                                inp: null,
                                cls: 0
                            };

                            window.__DEVTOOLS_SLOW_ELEMENTS__ = [];
                            window.__DEVTOOLS_PAINT_RECTS__ = [];

                            const selectorFor = (element) => {
                                if (!element || !element.tagName) return "";
                                if (element.id) return "#" + CSS.escape(element.id);
                                const classes = [...element.classList].slice(0, 2)
                                    .map((name) => "." + CSS.escape(name)).join("");
                                return element.tagName.toLowerCase() + classes;
                            };

                            const recordRect = (element, reason, duration = null) => {
                                if (!element || !element.getBoundingClientRect) return;
                                const box = element.getBoundingClientRect();
                                if (box.width <= 0 || box.height <= 0) return;
                                const item = {
                                    selector: selectorFor(element),
                                    name: element.tagName.toLowerCase(),
                                    reason,
                                    duration,
                                    rect: { x: box.x, y: box.y, width: box.width, height: box.height }
                                };
                                window.__DEVTOOLS_PAINT_RECTS__.push(item.rect);
                                if (window.__DEVTOOLS_PAINT_RECTS__.length > 100) {
                                    window.__DEVTOOLS_PAINT_RECTS__.shift();
                                }
                                if (reason === "largest-contentful-paint") {
                                    window.__DEVTOOLS_SLOW_ELEMENTS__ = [item];
                                }
                            };

                            new MutationObserver((records) => {
                                records.forEach((record) => recordRect(
                                    record.target.nodeType === Node.ELEMENT_NODE
                                        ? record.target
                                        : record.target.parentElement,
                                    "paint-invalidation"
                                ));
                            }).observe(document, {
                                attributes: true,
                                childList: true,
                                characterData: true,
                                subtree: true
                            });

                            // -------------------------
                            // LCP
                            // -------------------------

                            new PerformanceObserver(
                                (list) => {

                                    const entries =
                                        list.getEntries();

                                    const last =
                                        entries[
                                            entries.length - 1
                                        ];

                                    if (last) {

                                        window.__DEVTOOLS_PERF_METRICS__.lcp =
                                            last.startTime;

                                        recordRect(last.element, "largest-contentful-paint", last.startTime);

                                    }
                                }
                            ).observe({
                                type: "largest-contentful-paint",
                                buffered: true
                            });


                            // -------------------------
                            // CLS
                            // -------------------------

                            new PerformanceObserver(
                                (list) => {

                                    for (
                                        const entry
                                        of list.getEntries()
                                    ) {

                                        if (
                                            !entry.hadRecentInput
                                        ) {

                                            window.__DEVTOOLS_PERF_METRICS__.cls +=
                                                entry.value;

                                        }
                                    }
                                }
                            ).observe({
                                type: "layout-shift",
                                buffered: true
                            });


                            // -------------------------
                            // INP
                            // -------------------------

                            new PerformanceObserver(
                                (list) => {

                                    for (
                                        const entry
                                        of list.getEntries()
                                    ) {

                                        if (
                                            entry.interactionId
                                        ) {

                                            const current =
                                                window.__DEVTOOLS_PERF_METRICS__.inp;

                                            window.__DEVTOOLS_PERF_METRICS__.inp =
                                                Math.max(
                                                    current || 0,
                                                    entry.duration
                                                );

                                        }
                                    }
                                }
                            ).observe({
                                type: "event",
                                durationThreshold: 16,
                                buffered: true
                            });


                            return "PerformanceObserver installed";

                        })()
                    `,
                    returnByValue: true
                }
            );

            console.log(
                "Performance observer:",
                result.result?.value
            );

        } catch (error) {

            console.error(
                "Performance observer injection failed:",
                error.message
            );
        }
}

// ------------------------------------
// Collect Performance Metrics
// ------------------------------------
async function collectPerformanceMetrics(tabId) {

    try {

        const result =
            await chrome.debugger.sendCommand(
                {
                    tabId
                },
                "Runtime.evaluate",
                {
                    expression: `
                        JSON.stringify(
                            window.__DEVTOOLS_PERF_METRICS__ || {}
                        )
                    `,
                    returnByValue: true
                }
            );


        const raw =
            result.result?.value;


        console.log(
            "RAW PERFORMANCE:",
            raw
        );


        if (!raw) {
            return;
        }


        const metrics =
            JSON.parse(raw);

        await collectDomTelemetry(tabId);

        const snapshot = JSON.stringify(metrics);

        if (snapshot === lastPerformanceSnapshot) {
            return;
        }

        lastPerformanceSnapshot = snapshot;

        console.log(
            "PERFORMANCE METRICS:",
            metrics
        );


        sendToCaptureService({

            type: "PERFORMANCE_EVENT",

            tabId,

            url:
                "current-page",

            timestamp:
                Date.now(),

            metrics: {

                lcp:
                    metrics.lcp ?? null,

                inp:
                    metrics.inp ?? null,

                cls:
                    metrics.cls ?? 0
            }
        });

    } catch (error) {

        console.error(
            "Performance collection failed:",
            error.message
        );
    }
}

function rectFromBoxModel(model) {
    const quad = model?.border || model?.content;
    if (!Array.isArray(quad) || quad.length < 8) return null;
    const xs = [quad[0], quad[2], quad[4], quad[6]];
    const ys = [quad[1], quad[3], quad[5], quad[7]];
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

async function collectCookies(tabId, { throwOnError = false } = {}) {
  try {
    const location = await chrome.debugger.sendCommand(
      { tabId },
      "Runtime.evaluate",
      { expression: "location.href", returnByValue: true },
    );
    const url = location.result?.value;
    const result = await chrome.debugger.sendCommand(
      { tabId },
      "Network.getCookies",
      url ? { urls: [url] } : {},
    );
    sendToCaptureService({
      type: "COOKIE_SNAPSHOT",
      tabId,
      url,
      timestamp: Date.now(),
      cookies: result.cookies || []
    });
  } catch (error) {
    console.warn("Cookie collection failed:", error.message);
    if (throwOnError) throw error;
  }
}

async function installStorageObserver(tabId) {
  try {
    await chrome.debugger.sendCommand(
      { tabId },
      "Runtime.evaluate",
      { expression: STORAGE_OBSERVER_SOURCE, returnByValue: true },
    );
    await collectStorageChanges(tabId);
  } catch (error) {
    console.warn("Storage observer injection failed:", error.message);
  }
}

async function collectStorageChanges(tabId) {
  try {
    const result = await chrome.debugger.sendCommand(
      { tabId },
      "Runtime.evaluate",
      { expression: "JSON.stringify(window.__DEVTOOLS_STORAGE_DRAIN__ ? window.__DEVTOOLS_STORAGE_DRAIN__() : [])", returnByValue: true },
    );
    const changes = JSON.parse(result.result?.value || "[]");
    for (const change of changes) {
      sendToCaptureService({ type: "STORAGE_EVENT", tabId, ...change });
    }
  } catch (error) {
    console.warn("Storage collection failed:", error.message);
  }
}

function storageExpression({ storageArea, previousKey, key, value, remove = false }) {
  if (storageArea !== "localStorage" && storageArea !== "sessionStorage") {
    throw new Error("Unknown storage area");
  }
  const area = JSON.stringify(storageArea);
  const oldKey = JSON.stringify(previousKey);
  const nextKey = JSON.stringify(key);
  const nextValue = JSON.stringify(value);
  return remove
    ? `window[${area}].removeItem(${nextKey})`
    : `(() => { const storage = window[${area}]; if (${oldKey} !== null && ${oldKey} !== ${nextKey}) storage.removeItem(${oldKey}); storage.setItem(${nextKey}, ${nextValue}); })()`;
}

async function editStorage(tabId, payload, remove = false) {
  if (tabId !== attachedTabId) throw new Error("Debugger is not attached to the inspected tab");
  await chrome.debugger.sendCommand(
    { tabId },
    "Runtime.evaluate",
    { expression: storageExpression({ ...payload, remove }), returnByValue: true },
  );
  await collectStorageChanges(tabId);
}

async function collectDomTelemetry(tabId) {
    try {
        const result = await chrome.debugger.sendCommand(
            { tabId },
            "Runtime.evaluate",
            {
                expression: `JSON.stringify({
                    elements: window.__DEVTOOLS_SLOW_ELEMENTS__ || [],
                    rects: (window.__DEVTOOLS_PAINT_RECTS__ || []).splice(0)
                })`,
                returnByValue: true
            }
        );
        const telemetry = JSON.parse(result.result?.value || "{}");

        if (telemetry.rects?.length) {
            sendToCaptureService({
                type: "DOM_PAINT_RECTS", tabId, timestamp: Date.now(), rects: telemetry.rects
            });
        }
        if (!telemetry.elements?.length) return;

        const documentResult = await chrome.debugger.sendCommand({ tabId }, "DOM.getDocument", { depth: 0 });
        const rootNodeId = documentResult.root.nodeId;
        const elements = [];
        for (const candidate of telemetry.elements) {
            if (!candidate.selector) continue;
            const match = await chrome.debugger.sendCommand(
                { tabId }, "DOM.querySelector", { nodeId: rootNodeId, selector: candidate.selector }
            );
            if (!match.nodeId) continue;
            const [description, box] = await Promise.all([
                chrome.debugger.sendCommand({ tabId }, "DOM.describeNode", { nodeId: match.nodeId }),
                chrome.debugger.sendCommand({ tabId }, "DOM.getBoxModel", { nodeId: match.nodeId })
            ]);
            const element = {
                ...candidate,
                nodeId: match.nodeId,
                backendNodeId: description.node.backendNodeId,
                rect: rectFromBoxModel(box.model) || candidate.rect
            };
            elements.push(element);
        }
        if (!elements.length) return;

        await chrome.debugger.sendCommand(
            { tabId }, "Overlay.highlightNode", {
                backendNodeId: elements[0].backendNodeId,
                highlightConfig: {
                    showInfo: true,
                    contentColor: { r: 239, g: 68, b: 68, a: 0.28 },
                    borderColor: { r: 250, g: 204, b: 21, a: 0.85 }
                }
            }
        );
        sendToCaptureService({ type: "DOM_SLOW_ELEMENTS", tabId, timestamp: Date.now(), elements });
    } catch (error) {
        console.warn("DOM telemetry collection failed:", error.message);
    }
}

async function beginInspectMode(tabId) {
    if (tabId !== attachedTabId) throw new Error("Debugger is not attached to the inspected tab");
    await chrome.debugger.sendCommand({ tabId }, "Overlay.setInspectMode", {
        mode: "searchForNode",
        highlightConfig: {
            showInfo: true,
            contentColor: { r: 59, g: 130, b: 246, a: 0.25 },
            borderColor: { r: 96, g: 165, b: 250, a: 0.9 }
        }
    });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "START_DOM_INSPECT") {
      beginInspectMode(message.tabId)
        .then(() => sendResponse({ ok: true }))
        .catch((error) => sendResponse({ ok: false, error: error.message }));
      return true;
    }
    if (message?.type === "UPDATE_STORAGE") {
      editStorage(message.tabId, message)
        .then(() => sendResponse({ ok: true }))
        .catch((error) => sendResponse({ ok: false, error: error.message }));
      return true;
    }
    if (message?.type === "DELETE_STORAGE") {
      editStorage(message.tabId, message, true)
        .then(() => sendResponse({ ok: true }))
        .catch((error) => sendResponse({ ok: false, error: error.message }));
      return true;
    }
    if (message?.type === "REFRESH_COOKIES") {
      if (message.tabId !== attachedTabId) {
        sendResponse({ ok: false, error: "Debugger is not attached to the inspected tab" });
        return;
      }
      collectCookies(message.tabId, { throwOnError: true })
        .then(() => sendResponse({ ok: true }))
        .catch((error) => sendResponse({ ok: false, error: error.message }));
      return true;
    }
});
// ------------------------------------
// Extension action click
// ------------------------------------

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) {
    console.error("No active tab ID");

    return;
  }

  console.log(`Starting debugger for tab ${tab.id}`);

  try {
    await connectToCaptureService();

    await attachDebugger(tab.id);
  } catch (error) {
    console.error("Failed to start debugger:", error.message);
  }
});

// ------------------------------------
// CDP events
// ------------------------------------

chrome.debugger.onEvent.addListener(async (source, method, params) => {
  if (source.tabId !== attachedTabId) {
    return;
  }

  if (method === "Overlay.inspectNodeRequested") {
    try {
      const [description, box] = await Promise.all([
        chrome.debugger.sendCommand(
          { tabId: source.tabId },
          "DOM.describeNode",
          { backendNodeId: params.backendNodeId },
        ),
        chrome.debugger.sendCommand(
          { tabId: source.tabId },
          "DOM.getBoxModel",
          { backendNodeId: params.backendNodeId },
        ),
      ]);
      const node = description.node;
      sendToCaptureService({
        type: "DOM_INSPECTED",
        tabId: source.tabId,
        timestamp: Date.now(),
        node: {
          nodeId: node.nodeId,
          backendNodeId: params.backendNodeId,
          nodeName: node.nodeName,
          localName: node.localName,
          selector: node.nodeName.toLowerCase(),
          rect: rectFromBoxModel(box.model),
        },
      });
    } catch (error) {
      console.warn("Could not inspect selected node:", error.message);
    }
    return;
  }

  // ====================================
  // NETWORK REQUEST
  // ====================================

  if (method === "Network.requestWillBeSent") {
    requestStore.set(params.requestId, {
      method: params.request.method,

      url: params.request.url,

      headers: params.request.headers,
    });

    sendToCaptureService({
      type: "NETWORK_REQUEST",

      tabId: source.tabId,

      requestId: params.requestId,

      url: params.request.url,

      method: params.request.method,

      timestamp: params.timestamp,
    });
  }

  // ====================================
  // NETWORK RESPONSE
  // ====================================

  if (method === "Network.responseReceived") {
    const response = params.response;
    const originalRequest = requestStore.get(params.requestId);

    const responseData = {
      type: "NETWORK_RESPONSE",

      tabId: source.tabId,

      requestId: params.requestId,

      url: response.url,

      method: originalRequest?.method || "UNKNOWN",

      status: response.status,

      statusText: response.statusText,

      mimeType: response.mimeType,

      headers: response.headers,

      timestamp: params.timestamp,
    };

    console.log("RESPONSE:", response.status, response.url);

    sendToCaptureService(responseData);

    // --------------------------------
    // Failed HTTP request
    // --------------------------------

    if (response.status >= 400 && response.status < 600) {
      console.log("FAILED REQUEST:", response.status, response.url);

      let responseBody = null;

      try {
        const result = await chrome.debugger.sendCommand(
          {
            tabId: source.tabId,
          },
          "Network.getResponseBody",
          {
            requestId: params.requestId,
          },
        );

        responseBody = result.body;
      } catch (error) {
        console.warn("Could not get response body:", error.message);
      }

      sendToCaptureService({
        type: "FAILED_REQUEST",

        tabId: source.tabId,

        requestId: params.requestId,

        url: response.url,

        method: originalRequest?.method || "UNKNOWN",

        status: response.status,

        statusText: response.statusText,

        mimeType: response.mimeType,

        requestHeaders: originalRequest?.headers || {},

        responseHeaders: response.headers || {},

        responseBody,

        timestamp: params.timestamp,
      });
    }

    requestStore.delete(params.requestId);
  }
  // ====================================
  // CONSOLE / LOG ERRORS
  // ====================================

  if (method === "Log.entryAdded") {
    const entry = params.entry;

    const errorEvent = {
      type: "ERROR_EVENT",

      tabId: source.tabId,

      message: entry.text || "Unknown console error",

      url: entry.url || "",

      source: entry.source || "console",

      timestamp: entry.timestamp ? entry.timestamp / 1000 : Date.now() / 1000,
    };

    console.log("ERROR:", errorEvent.message);

    sendToCaptureService(errorEvent);

    // Also check for security-relevant console logs (CSP or Mixed Content)
    const text = entry.text || "";
    const isCSP = /Content Security Policy|CSP/i.test(text);
    const isMixedContent = /mixed content/i.test(text);
    if (isCSP || isMixedContent || entry.source === "security") {
      const securityType = isCSP ? "CSP_VIOLATION" : (isMixedContent ? "MIXED_CONTENT" : "SECURITY_OTHER");
      sendToCaptureService({
        type: "SECURITY_EVENT",
        tabId: source.tabId,
        timestamp: Date.now(),
        securityType: securityType,
        message: text,
        url: entry.url || "",
        source: entry.source || "console",
        level: entry.level || "warning"
      });
    }
  }

  // ====================================
  // SECURITY STATE CHANGED
  // ====================================
  if (method === "Security.securityStateChanged") {
    const explanations = params.explanations || [];
    for (const exp of explanations) {
      if (exp.mixedContentType && exp.mixedContentType !== "none") {
        sendToCaptureService({
          type: "SECURITY_EVENT",
          tabId: source.tabId,
          timestamp: Date.now(),
          securityType: "MIXED_CONTENT",
          message: `${exp.summary}: ${exp.description}`,
          mixedContentType: exp.mixedContentType,
          securityState: params.securityState
        });
      }
    }
  }

  // ====================================
  // VISIBLE SECURITY STATE CHANGED
  // ====================================
  if (method === "Security.visibleSecurityStateChanged") {
    const state = params.visibleSecurityState || {};
    const safetyExplanations = state.safetyExplanations || [];
    for (const exp of safetyExplanations) {
      if (exp.mixedContentType && exp.mixedContentType !== "none") {
        sendToCaptureService({
          type: "SECURITY_EVENT",
          tabId: source.tabId,
          timestamp: Date.now(),
          securityType: "MIXED_CONTENT",
          message: `${exp.summary}: ${exp.description}`,
          mixedContentType: exp.mixedContentType,
          securityState: state.securityState
        });
      }
    }
  }

  // ====================================
  // JAVASCRIPT EXCEPTIONS
  // ====================================
  if (method === "Runtime.exceptionThrown") {
    const exceptionDetails = params.exceptionDetails;

    const exception = exceptionDetails.exception;

    const errorEvent = {
      type: "ERROR_EVENT",

      tabId: source.tabId,

      message:
        exception?.description ||
        exceptionDetails.text ||
        "JavaScript exception",

      url: exceptionDetails.url || "",

      stack: exception?.description || "",

      source: "javascript",

      timestamp: exceptionDetails.timestamp
        ? exceptionDetails.timestamp / 1000
        : Date.now() / 1000,

      lineNumber: exceptionDetails.lineNumber ?? null,

      columnNumber: exceptionDetails.columnNumber ?? null,
    };

    console.log("RUNTIME ERROR:", errorEvent.message);

    sendToCaptureService(errorEvent);
  }

  if (method === "Network.loadingFailed") {
    console.log("NETWORK LOAD FAILED:", params.errorText, params.requestId);

    const originalRequest = requestStore.get(params.requestId);

    sendToCaptureService({
      type: "FAILED_REQUEST",

      tabId: source.tabId,

      requestId: params.requestId,

      url: originalRequest?.url || "",

      method: originalRequest?.method || "UNKNOWN",

      status: null,

      errorText: params.errorText,

      canceled: params.canceled || false,

      blockedReason: params.blockedReason || null,

      timestamp: params.timestamp,
    });

    requestStore.delete(params.requestId);
  }
});

// ------------------------------------
// Debugger detached
// ------------------------------------

chrome.debugger.onDetach.addListener((source, reason) => {
  if (source.tabId !== attachedTabId) {
    return;
  }

  console.log(`Debugger detached from tab ${source.tabId}`);

  console.log("Reason:", reason);

  sendToCaptureService({
    type: "DEBUGGER_DETACHED",

    tabId: source.tabId,

    reason: reason,
  });

  if (performanceTimer) {

    clearInterval(
        performanceTimer
    );

    performanceTimer = null;
  }

  if (storageTimer) {
    clearInterval(storageTimer);
    storageTimer = null;
  }

  if (cookieTimer) {
    clearInterval(cookieTimer);
    cookieTimer = null;
  }

  lastPerformanceSnapshot = null;
  attachedTabId = null;
});

// ------------------------------------
// Tab closed
// ------------------------------------

chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId !== attachedTabId) {
    return;
  }

  console.log(`Attached tab ${tabId} was closed`);

  attachedTabId = null;
});
