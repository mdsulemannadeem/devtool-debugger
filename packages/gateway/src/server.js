import http from "http";

import { PORT } from "./config/env.js";

import {
    createSocketServer
} from "./ws/index.js";

import {
    connectProducer,
    publishPerformanceForAI
} from "./mq/producer.js";

import {
    startConsumer
} from "./mq/consumer.js";

import {
    startAIResultsConsumer
} from "./mq/ai-results-consumer.js";

import {
    broadcastEvent
} from "./ws/broadcast.js";


const httpServer = http.createServer();

const io = createSocketServer(httpServer);


// ------------------------------------
// Start Gateway
// ------------------------------------

async function start() {

    try {

        // --------------------------------
        // RabbitMQ producer
        // Used for AI requests
        // --------------------------------

        await connectProducer();


        // --------------------------------
        // Performance events consumer
        // --------------------------------

        await startConsumer(
            "perf-events",

            (data) => {

                console.log(
                    "[gateway] Performance event received:",
                    data.eventType
                );


                // --------------------------------
                // Send performance event to panel
                // --------------------------------

                io.emit(
                    data.eventType.startsWith("DOM_")
                        ? "DOM_EVENT"
                        : "PERFORMANCE_EVENT",
                    data
                );


                if (data.eventType.startsWith("DOM_")) {
                    return;
                }

                // --------------------------------
                // Forward performance event to AI
                // --------------------------------

                const published =
                    publishPerformanceForAI(data);


                if (published) {

                    console.log(
                        "[gateway] Performance event forwarded to AI service"
                    );

                } else {

                    console.error(
                        "[gateway] Failed to forward performance event to AI service"
                    );

                }

            }
        );


        // --------------------------------
        // Error events consumer
        // --------------------------------

        await startConsumer(
            "error-events",

            (data) => {

                console.log(
                    "[gateway] Error event received:",
                    data.eventType
                );


                broadcastEvent(
                    io,
                    data
                );

            }
        );

        await startConsumer(
            "storage-events",

            (data) => {
                io.emit("STORAGE_EVENT", data);
            }
        );

        await startConsumer(
            "cookie-events",

            (data) => {
                io.emit("COOKIE_SNAPSHOT", data);
            }
        );


        // --------------------------------
        // AI results consumer
        // --------------------------------

        await startAIResultsConsumer(io);


        // --------------------------------
        // HTTP + Socket.IO server
        // --------------------------------

        httpServer.listen(
            PORT,

            () => {

                console.log(
                    `[gateway] Gateway running on port ${PORT}`
                );

            }
        );

    } catch (error) {

        console.error(
            "[gateway] Failed to start:",
            error
        );

        process.exit(1);

    }
}


start();
