const {
    startConsumer
} = require("./mq/consumer");

const {
    startAIRequestConsumer
} = require("./mq/request-consumer");

const {
    connectProducer,
    publishAIStreamChunk,
    publishAIExplanationDone,
    publishAIResult
} = require("./mq/producer");

const {
    explainErrorStream,
    explainFailedRequestStream
} = require("./ai/error-explainer");

async function start() {

    console.log(
        "[ai-svc] Starting AI worker..."
    );

    await connectProducer();

    // Existing error-events consumer
    await startConsumer(
        async (errorEvent) => {

            console.log(
                "[ai-svc] Error received:",
                errorEvent.eventType
            );

            // Monday wala processing
            // yahan existing logic rehne do
        }
    );

    // Tuesday explain requests
    await startAIRequestConsumer(
        async (request) => {

            console.log(
                "[ai-svc] AI request received:",
                request.type,
                request.errorId
            );

            try {

                if (
                    request.type === "EXPLAIN_FAILED_REQUEST"
                ) {

                    await explainFailedRequestStream(
                        request.failedRequest,

                        async (chunk) => {

                            console.log(
                                "[ai-svc] Failed request chunk:",
                                chunk
                            );

                            publishAIStreamChunk(
                                request.errorId,
                                chunk
                            );
                        }
                    );

                } else {

                    await explainErrorStream(
                        request,

                        async (chunk) => {

                            console.log(
                                "[ai-svc] Chunk:",
                                chunk
                            );

                            publishAIStreamChunk(
                                request.errorId,
                                chunk
                            );
                        }
                    );
                }

                publishAIExplanationDone(
                    request.errorId
                );

                console.log(
                    "[ai-svc] Explanation completed:",
                    request.errorId
                );

            } catch (error) {

                console.error(
                    "[ai-svc] Failed request analysis error:",
                    error.message
                );

                publishAIResult({
                    eventType:
                        "AI_EXPLANATION_ERROR",

                    errorId:
                        request.errorId,

                    error:
                        error.message,

                    timestamp:
                        Date.now()
                });

                throw error;
            }
        }
    );

    console.log(
        "[ai-svc] AI worker is running"
    );
}

start().catch(
    (error) => {

        console.error(
            "[ai-svc] Fatal error:",
            error
        );

        process.exit(1);
    }
);