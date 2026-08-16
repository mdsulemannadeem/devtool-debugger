const amqp = require("amqplib");

const {
    RABBITMQ_URL,
    ERROR_QUEUE_NAME
} = require("../config/env");

async function startConsumer(onMessage) {

    const connection =
        await amqp.connect(RABBITMQ_URL);

    const channel =
        await connection.createChannel();

    await channel.assertQueue(
        ERROR_QUEUE_NAME,
        {
            durable: true
        }
    );

    // Important:
    // ek worker ko ek time par limited messages
    await channel.prefetch(1);

    console.log(
        `[ai-svc] Listening on queue: ${ERROR_QUEUE_NAME}`
    );

    channel.consume(
        ERROR_QUEUE_NAME,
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
                    "[ai-svc] Error received:",
                    data.eventType
                );

                await onMessage(data);

                // Manual ACK
                channel.ack(msg);

            } catch (error) {

                console.error(
                    "[ai-svc] Failed to process error:",
                    error.message
                );

                // Message ko lost hone se bachane ke liye
                channel.nack(
                    msg,
                    false,
                    true
                );
            }
        }
    );

    connection.on(
        "error",
        (error) => {
            console.error(
                "[ai-svc] RabbitMQ error:",
                error.message
            );
        }
    );

    connection.on(
        "close",
        () => {
            console.log(
                "[ai-svc] RabbitMQ connection closed"
            );
        }
    );

    return {
        connection,
        channel
    };
}

module.exports = {
    startConsumer
};