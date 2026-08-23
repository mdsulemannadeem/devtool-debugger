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


const {
    startPerformanceConsumer
} = require("./mq/performance-consumer");


const {
    startSecurityConsumer
} = require("./mq/security-consumer");


const {
    classifySecurityEvent
} = require("./ai/security-classifier");


// ====================================
// START AI WORKER
// ====================================

async function start() {

    console.log(
        "[ai-svc] Starting AI worker..."
    );


    // ====================================
    // RabbitMQ Producer
    // ====================================

    await connectProducer();


    // ====================================
    // ERROR EVENTS
    // ====================================

    await startConsumer(
        async (errorEvent) => {

            console.log(
                "[ai-svc] Error received:",
                errorEvent.eventType
            );

            // Existing Monday error processing.
            // Keep your existing error-events
            // processing here.

        }
    );


    // ====================================
    // AI REQUESTS
    // ====================================

    await startAIRequestConsumer(
        async (request) => {

            console.log(
                "[ai-svc] AI request received:",
                request.type,
                request.errorId
            );


            try {

                // --------------------------------
                // Failed request explanation
                // --------------------------------

                if (
                    request.type ===
                    "EXPLAIN_FAILED_REQUEST"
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

                }

                // --------------------------------
                // Normal error explanation
                // --------------------------------

                else {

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


                // --------------------------------
                // Explanation completed
                // --------------------------------

                publishAIExplanationDone(
                    request.errorId
                );


                console.log(
                    "[ai-svc] Explanation completed:",
                    request.errorId
                );

            } catch (error) {

                console.error(
                    "[ai-svc] AI explanation error:",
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


    // ====================================
    // PERFORMANCE EVENTS
    // ====================================

    await startPerformanceConsumer();


    // ====================================
    // SECURITY EVENTS
    // ====================================

    await startSecurityConsumer(
        async (securityEvent) => {

            console.log(
                "[ai-svc] Security event received:",
                securityEvent.eventType,
                securityEvent.correlationId
            );

            try {

                const analysis =
                    await classifySecurityEvent(
                        securityEvent
                    );

                publishAIResult({

                    eventType:
                        "AI_SECURITY_SEVERITY_REPORT",

                    correlationId:
                        securityEvent.correlationId,

                    timestamp:
                        Date.now(),

                    data: {

                        originalSecurityEvent:
                            securityEvent.data || securityEvent,

                        classification:
                            analysis.classification,

                        badPatterns:
                            analysis.badPatterns,

                        report:
                            analysis.report
                    }
                });

                console.log(
                    "[ai-svc] Security severity report published:",
                    securityEvent.correlationId
                );

            } catch (error) {

                publishAIResult({

                    eventType:
                        "AI_SECURITY_CLASSIFICATION_ERROR",

                    correlationId:
                        securityEvent.correlationId,

                    error:
                        error.message,

                    timestamp:
                        Date.now()
                });

                throw error;
            }
        }
    );


    // ====================================
    // WORKER READY
    // ====================================

    console.log(
        "[ai-svc] AI worker is running"
    );
}


// ====================================
// START
// ====================================

start().catch(
    (error) => {

        console.error(
            "[ai-svc] Fatal error:",
            error
        );

        process.exit(1);
    }
);