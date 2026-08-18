import { Server } from "socket.io";

import { log } from "../utils/logger.js";

import {
    publishPerformanceForAI,
    publishAIRequest
} from "../mq/producer.js";

export function createSocketServer(httpServer) {

    const io = new Server(
        httpServer,
        {
            cors: {
                origin: "*"
            }
        }
    );

    io.on(
        "connection",
        (socket) => {

            log(
                "Client connected:",
                socket.id
            );

            // ----------------------------
            // Explain error
            // ----------------------------

            socket.on(
                "EXPLAIN_ERROR",
                (data) => {

                    console.log(
                        "[gateway] Explain request:",
                        data.errorId
                    );

                    // Tell panel that generation started

                    socket.emit(
                        "AI_EXPLANATION_START",
                        {
                            errorId:
                                data.errorId
                        }
                    );

                    // Send request to ai-svc

                    publishAIRequest({
                        type:
                            "EXPLAIN_ERROR",

                        errorId:
                            data.errorId,

                        error:
                            data.error,

                        requestedAt:
                            Date.now()
                    });
                }
            );

            socket.on(
                "EXPLAIN_FAILED_REQUEST",
                (data) => {

                    console.log(
                        "[gateway] Failed request analysis:",
                        data.errorId
                    );

                    socket.emit(
                        "AI_EXPLANATION_START",
                        {
                            errorId:
                                data.errorId
                        }
                    );

                    publishAIRequest({
                        type:
                            "EXPLAIN_FAILED_REQUEST",

                        errorId:
                            data.errorId,

                        failedRequest:
                            data.failedRequest,

                        requestedAt:
                            Date.now()
                    });
                }
            );

            // ----------------------------
            // Disconnect
            // ----------------------------

            socket.on(
                "disconnect",
                (reason) => {

                    log(
                        "Client disconnected:",
                        socket.id,
                        reason
                    );
                }
            );
        }
    );

    return io;
}