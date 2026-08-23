const http = require("http");
const { Server } = require("socket.io");
const {
    connectQueue,
    publishNetworkEvent,
    publishErrorEvent,
    publishPerformanceEvent,
    publishStorageEvent,
    publishCookieEvent,
    publishSecurityEvent
} = require("./queue");
const { normalizePerformanceEvent } = require("./performance");
const { groupErrorEvent } = require("./error-dedupe");
const { normalizeSlowElements } = require("./dom/slow-elements");
const { normalizeInspectedNode } = require("./dom/inspector");
const { normalizeCookieSnapshot } = require("./cookies");

const server = http.createServer();
const errorState = new Map();

const io = new Server(server, {
    cors: {
        origin: "*"
    }
});

io.on("connection", (socket) => {

    console.log(
        "Extension connected:",
        socket.id
    );


    socket.on("EXTENSION_CONNECTED", (data) => {

        console.log(
            "Extension ready:",
            data
        );
    });


    socket.on("DEBUGGER_ATTACHED", (data) => {

        console.log(
            "Debugger attached:",
            data
        );
    });


    socket.on("NETWORK_REQUEST", (data) => {

        console.log(
            "Network request:",
            data
        );

        publishNetworkEvent({
            eventType: "NETWORK_REQUEST",
            correlationId: data.requestId,
            timestamp: Date.now(),
            data: data
        });
    });


    socket.on("NETWORK_RESPONSE", (data) => {

        console.log(
            "Network response:",
            data
        );

        publishNetworkEvent({
            eventType: "NETWORK_RESPONSE",
            correlationId: data.requestId,
            timestamp: Date.now(),
            data: data
        });
    });

    socket.on("PERFORMANCE_EVENT", (data) => {
        const normalized = normalizePerformanceEvent(data);

        console.log(
            "Performance event captured:",
            normalized.metrics
        );

        publishPerformanceEvent({
            eventType: "PERFORMANCE_EVENT",
            correlationId: `${normalized.tabId}-${normalized.timestamp}`,
            timestamp: Date.now(),
            data: normalized
        });
    });

    socket.on("DOM_SLOW_ELEMENTS", (data) => {
        const normalized = {
            type: "DOM_SLOW_ELEMENTS",
            tabId: data.tabId,
            url: data.url || "current-page",
            timestamp: data.timestamp || Date.now(),
            elements: normalizeSlowElements(data)
        };

        publishPerformanceEvent({
            eventType: normalized.type,
            correlationId: `${normalized.tabId}-${normalized.timestamp}`,
            timestamp: normalized.timestamp,
            data: normalized
        });
    });

    socket.on("DOM_PAINT_RECTS", (data) => {
        publishPerformanceEvent({
            eventType: "DOM_PAINT_RECTS",
            correlationId: `${data.tabId}-${data.timestamp || Date.now()}`,
            timestamp: data.timestamp || Date.now(),
            data: {
                type: "DOM_PAINT_RECTS",
                tabId: data.tabId,
                timestamp: data.timestamp || Date.now(),
                rects: (data.rects || []).slice(0, 100)
            }
        });
    });

    socket.on("DOM_INSPECTED", (data) => {
        const normalized = {
            type: "DOM_INSPECTED",
            tabId: data.tabId,
            timestamp: data.timestamp || Date.now(),
            node: normalizeInspectedNode(data.node)
        };
        publishPerformanceEvent({
            eventType: normalized.type,
            correlationId: `${normalized.tabId}-${normalized.timestamp}`,
            timestamp: normalized.timestamp,
            data: normalized
        });
    });

    socket.on("DOM_DEBUGGER_ERROR", (data) => {
        publishPerformanceEvent({
            eventType: "DOM_DEBUGGER_ERROR",
            correlationId: `${data.tabId || "unknown"}-${Date.now()}`,
            timestamp: Date.now(),
            data
        });
    });

    socket.on("STORAGE_EVENT", (data) => {
        const normalized = {
            eventType: "STORAGE_EVENT",
            correlationId: `${data.tabId}-${data.storageArea}-${data.timestamp || Date.now()}`,
            timestamp: data.timestamp || Date.now(),
            data: {
                tabId: data.tabId,
                storageArea: data.storageArea,
                operation: data.operation,
                key: data.key ?? null,
                oldValue: data.oldValue ?? null,
                value: data.value ?? null,
                entries: Array.isArray(data.entries) ? data.entries : []
            }
        };

        publishStorageEvent(normalized);
    });

    socket.on("COOKIE_SNAPSHOT", (data) => {
        const normalized = normalizeCookieSnapshot(data);
        publishCookieEvent({
            eventType: "COOKIE_SNAPSHOT",
            correlationId: `${normalized.tabId}-${normalized.timestamp}`,
            timestamp: normalized.timestamp,
            data: normalized
        });
    });

    socket.on("SECURITY_EVENT", (data) => {
        console.log("Security event captured:", data);
        publishSecurityEvent({
            eventType: "SECURITY_EVENT",
            correlationId: `${data.tabId}-${data.securityType}-${data.timestamp}`,
            timestamp: data.timestamp,
            data: data
        });
    });


    socket.on("ERROR_EVENT", (data) => {

        const groupedEvent = groupErrorEvent(errorState, data);

        console.log(
            "Error event captured:",
            groupedEvent
        );

        publishErrorEvent({
            eventType: "ERROR_EVENT",
            correlationId: groupedEvent.groupKey,
            timestamp: Date.now(),
            data: groupedEvent
        });
    });


    socket.on("DEBUGGER_DETACHED", (data) => {

        console.log(
            "Debugger detached:",
            data
        );
    });

    socket.on(
    "FAILED_REQUEST",
    (data) => {

        console.log(
            "Failed request:",
            data.status,
            data.url
        );


        publishErrorEvent({

            eventType:
                "FAILED_REQUEST",

            correlationId:
                data.requestId,

            timestamp:
                Date.now(),

            data
        });
    }
);


    socket.on("disconnect", (reason) => {

        console.log(
            "Extension disconnected:",
            reason
        );
    });
});


async function startServer() {

    try {

        await connectQueue();

        server.listen(8082, () => {

            console.log(
                "capture-svc Socket.IO server running on port 8082"
            );

        });

    } catch (error) {

        console.error(
            "Failed to start capture-svc:",
            error
        );

        process.exit(1);
    }
}

startServer();
