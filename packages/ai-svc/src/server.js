const {
    startConsumer
} = require("./mq/consumer");

const {
    startAIRequestConsumer
} = require("./mq/request-consumer");

const {
    connectProducer,
    publishAIStreamChunk,
    publishAIExplanationDone
} = require("./mq/producer");

const {
    explainErrorStream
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
                "[ai-svc] Explain request:",
                request.errorId
            );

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

            publishAIExplanationDone(
                request.errorId
            );

            console.log(
                "[ai-svc] Explanation completed:",
                request.errorId
            );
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