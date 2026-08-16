const amqp = require("amqplib");

const {
    RABBITMQ_URL
} = require("../config/env");

const AI_REQUEST_QUEUE =
    "ai-requests";

async function startAIRequestConsumer(
    onMessage
) {

    const connection =
        await amqp.connect(
            RABBITMQ_URL
        );

    const channel =
        await connection.createChannel();

    await channel.assertQueue(
        AI_REQUEST_QUEUE,
        {
            durable: true
        }
    );

    await channel.prefetch(1);

    console.log(
        `[ai-svc] Listening on queue: ${AI_REQUEST_QUEUE}`
    );

    channel.consume(
        AI_REQUEST_QUEUE,
        async (msg) => {

            if (!msg) {
                return;
            }

            try {

                const data =
                    JSON.parse(
                        msg.content.toString()
                    );

                console.log(
                    "[ai-svc] AI request received:",
                    data.errorId
                );

                await onMessage(data);

                channel.ack(msg);

            } catch (error) {

                console.error(
                    "[ai-svc] AI request failed:",
                    error.message
                );

                channel.nack(
                    msg,
                    false,
                    true
                );
            }
        }
    );
}

module.exports = {
    startAIRequestConsumer
};