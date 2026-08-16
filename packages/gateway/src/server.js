import http from "http";

import { PORT } from "./config/env.js";

import {
    createSocketServer
} from "./ws/index.js";

import {
    connectProducer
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
        // Network events consumer
        // --------------------------------

        await startConsumer(
            "network-events",
            (data) => {

                console.log(
                    "[gateway] Network event received:",
                    data.eventType
                );

                broadcastEvent(
                    io,
                    data
                );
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