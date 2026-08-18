const amqp = require("amqplib");

const {
    RABBITMQ_URL
} = require("../config/env");

const {
    analyzePerformance
} = require("../ai/performance");

const PERF_QUEUE = "ai-performance-events";
const RESULT_QUEUE = "ai-results";

async function startPerformanceConsumer() {

    const connection =
        await amqp.connect(RABBITMQ_URL);

    const channel =
        await connection.createChannel();

    await channel.assertQueue(
        PERF_QUEUE,
        {
            durable: true
        }
    );

    await channel.assertQueue(
        RESULT_QUEUE,
        {
            durable: true
        }
    );

    console.log(
        `[ai-svc] Listening on queue: ${PERF_QUEUE}`
    );

    channel.consume(
        PERF_QUEUE,
        async (msg) => {

            if (!msg) {
                return;
            }

            try {

                const event =
                    JSON.parse(
                        msg.content.toString()
                    );

                console.log(
                    "[ai-svc] Performance event received:",
                    event.eventType
                );

                const report =
                    await analyzePerformance(event);

                const result = {

                    eventType:
                        "AI_PERFORMANCE_REPORT",

                    correlationId:
                        event.correlationId,

                    timestamp:
                        Date.now(),

                    data: {

                        originalPerformance:
                            event.data,

                        report

                    }

                };

                channel.sendToQueue(

                    RESULT_QUEUE,

                    Buffer.from(
                        JSON.stringify(result)
                    ),

                    {
                        persistent: true,
                        contentType:
                            "application/json"
                    }
                );

                console.log(
                    "[ai-svc] Performance report published"
                );

                channel.ack(msg);

            } catch (error) {

                console.error(
                    "[ai-svc] Performance analysis failed:",
                    error.message
                );

                channel.nack(
                    msg,
                    false,
                    false
                );
            }
        }
    );
}

module.exports = {
    startPerformanceConsumer
};