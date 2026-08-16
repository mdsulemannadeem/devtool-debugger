import { io } from "socket.io-client";

console.log("DevTools Debugger started");

let attachedTabId = null;
let socket = null;

// ------------------------------------
// Connect to capture service
// ------------------------------------

function connectToCaptureService() {
    if (socket && socket.connected) {
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        socket = io("http://localhost:8082", {
            transports: ["websocket"]
        });

        socket.on("connect", () => {
            console.log(
                "Connected to capture-svc:",
                socket.id
            );

            socket.emit("EXTENSION_CONNECTED", {
                message: "Extension connected successfully"
            });

            resolve();
        });

        socket.on("disconnect", (reason) => {
            console.log(
                "capture-svc disconnected:",
                reason
            );
        });

        socket.on("connect_error", (error) => {
            console.error(
                "capture-svc connection error:",
                error.message
            );

            reject(error);
        });
    });
}

// ------------------------------------
// Send captured event
// ------------------------------------

function sendToCaptureService(data) {
    if (!socket || !socket.connected) {
        console.warn(
            "capture-svc is not connected"
        );

        return;
    }

    socket.emit(data.type, data);
}

// ------------------------------------
// Attach debugger
// ------------------------------------

async function attachDebugger(tabId) {

    if (attachedTabId === tabId) {

        console.log(
            `Debugger already attached to tab ${tabId}`
        );

        return;
    }

    if (attachedTabId !== null) {

        console.log(
            `Debugger already attached to tab ${attachedTabId}`
        );

        return;
    }

    try {

        console.log(
            `Attaching debugger to tab ${tabId}...`
        );

        await chrome.debugger.attach(
            {
                tabId: tabId
            },
            "1.3"
        );

        attachedTabId = tabId;

        console.log(
            `Debugger attached successfully to tab ${tabId}`
        );

        // ------------------------------------
        // Enable Network domain
        // ------------------------------------

        await chrome.debugger.sendCommand(
            {
                tabId: tabId
            },
            "Network.enable"
        );

        console.log(
            "Network domain enabled"
        );

        // ------------------------------------
        // Enable Log domain
        // ------------------------------------

        await chrome.debugger.sendCommand(
            {
                tabId: tabId
            },
            "Log.enable"
        );

        console.log(
            "Log domain enabled"
        );

        // ------------------------------------
        // Enable Runtime domain
        // ------------------------------------

        await chrome.debugger.sendCommand(
            {
                tabId: tabId
            },
            "Runtime.enable"
        );

        console.log(
            "Runtime domain enabled"
        );

        // ------------------------------------
        // Tell capture service
        // ------------------------------------

        sendToCaptureService({
            type: "DEBUGGER_ATTACHED",
            tabId: tabId
        });

    } catch (error) {

        console.error(
            "Debugger attach failed:",
            error.message
        );

        if (
            error.message &&
            error.message
                .toLowerCase()
                .includes("attached")
        ) {

            console.warn(
                "Debugger is already attached to this tab."
            );

            attachedTabId = tabId;

            try {

                await chrome.debugger.sendCommand(
                    {
                        tabId: tabId
                    },
                    "Network.enable"
                );

                console.log(
                    "Network domain enabled on existing debugger session"
                );

                await chrome.debugger.sendCommand(
                    {
                        tabId: tabId
                    },
                    "Log.enable"
                );

                console.log(
                    "Log domain enabled on existing debugger session"
                );

                await chrome.debugger.sendCommand(
                    {
                        tabId: tabId
                    },
                    "Runtime.enable"
                );

                console.log(
                    "Runtime domain enabled on existing debugger session"
                );

            } catch (existingDebuggerError) {

                console.error(
                    "Could not enable debugger domains:",
                    existingDebuggerError.message
                );
            }
        }
    }
}

// ------------------------------------
// Extension action click
// ------------------------------------

chrome.action.onClicked.addListener(
    async (tab) => {

        if (!tab.id) {

            console.error(
                "No active tab ID"
            );

            return;
        }

        console.log(
            `Starting debugger for tab ${tab.id}`
        );

        try {

            await connectToCaptureService();

            await attachDebugger(tab.id);

        } catch (error) {

            console.error(
                "Failed to start debugger:",
                error.message
            );
        }
    }
);

// ------------------------------------
// CDP events
// ------------------------------------

chrome.debugger.onEvent.addListener(
    (source, method, params) => {

        if (
            source.tabId !== attachedTabId
        ) {
            return;
        }

        // ====================================
        // NETWORK REQUEST
        // ====================================

        if (
            method === "Network.requestWillBeSent"
        ) {

            const request = {

                type: "NETWORK_REQUEST",

                tabId: source.tabId,

                requestId: params.requestId,

                url: params.request.url,

                method: params.request.method,

                timestamp: params.timestamp
            };

            console.log(
                "REQUEST:",
                request.url
            );

            sendToCaptureService(request);
        }

        // ====================================
        // NETWORK RESPONSE
        // ====================================

        if (
            method === "Network.responseReceived"
        ) {

            const response = {

                type: "NETWORK_RESPONSE",

                tabId: source.tabId,

                requestId: params.requestId,

                url: params.response.url,

                status: params.response.status,

                mimeType: params.response.mimeType,

                timestamp: params.timestamp
            };

            console.log(
                "RESPONSE:",
                response.status,
                response.url
            );

            sendToCaptureService(response);
        }

        // ====================================
        // CONSOLE / LOG ERRORS
        // ====================================

        if (
            method === "Log.entryAdded"
        ) {

            const entry = params.entry;

            const errorEvent = {

                type: "ERROR_EVENT",

                tabId: source.tabId,

                message:
                    entry.text ||
                    "Unknown console error",

                url:
                    entry.url ||
                    "",

                source:
                    entry.source ||
                    "console",

                timestamp:
                    entry.timestamp
                        ? entry.timestamp / 1000
                        : Date.now() / 1000
            };

            console.log(
                "ERROR:",
                errorEvent.message
            );

            sendToCaptureService(errorEvent);
        }

        // ====================================
        // JAVASCRIPT EXCEPTIONS
        // ==================================== 
    if (
            method === "Runtime.exceptionThrown"
        ) {

            const exceptionDetails =
                params.exceptionDetails;

            const exception =
                exceptionDetails.exception;

            const errorEvent = {

                type: "ERROR_EVENT",

                tabId: source.tabId,

                message:
                    exception?.description ||
                    exceptionDetails.text ||
                    "JavaScript exception",

                url:
                    exceptionDetails.url ||
                    "",

                stack:
                    exception?.description ||
                    "",

                source:
                    "javascript",

                timestamp:
                    exceptionDetails.timestamp
                        ? exceptionDetails.timestamp / 1000
                        : Date.now() / 1000,

                lineNumber:
                    exceptionDetails.lineNumber ??
                    null,

                columnNumber:
                    exceptionDetails.columnNumber ??
                    null
            };

            console.log(
                "RUNTIME ERROR:",
                errorEvent.message
            );

            sendToCaptureService(errorEvent);
        }
    }
);

// ------------------------------------
// Debugger detached
// ------------------------------------

chrome.debugger.onDetach.addListener(
    (source, reason) => {

        if (
            source.tabId !== attachedTabId
        ) {
            return;
        }

        console.log(
            `Debugger detached from tab ${source.tabId}`
        );

        console.log(
            "Reason:",
            reason
        );

        sendToCaptureService({

            type: "DEBUGGER_DETACHED",

            tabId: source.tabId,

            reason: reason
        });

        attachedTabId = null;
    }
);

// ------------------------------------
// Tab closed
// ------------------------------------

chrome.tabs.onRemoved.addListener(
    (tabId) => {

        if (
            tabId !== attachedTabId
        ) {
            return;
        }

        console.log(
            `Attached tab ${tabId} was closed`
        );

        attachedTabId = null;
    }
);