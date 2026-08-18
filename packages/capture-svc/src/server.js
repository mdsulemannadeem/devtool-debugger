const http = require("http");
const { Server } = require("socket.io");
const {
    connectQueue,
    publishNetworkEvent,
    publishErrorEvent,
    publishPerformanceEvent
} = require("./queue");
const { normalizePerformanceEvent } = require("./performance");
const { groupErrorEvent } = require("./error-dedupe");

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