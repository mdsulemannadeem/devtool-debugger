const amqp = require("amqplib");

const {
    RABBITMQ_URL,
    SECURITY_QUEUE_NAME
} = require("../config/env");

async function startSecurityConsumer(onMessage) {
    const connection =
        await amqp.connect(RABBITMQ_URL);

    const channel =
        await connection.createChannel();

    await channel.assertQueue(
        SECURITY_QUEUE_NAME,
        {
            durable: true
        }
    );

    await channel.prefetch(1);

    console.log(
        `[ai-svc] Listening on queue: ${SECURITY_QUEUE_NAME}`
    );

    channel.consume(
        SECURITY_QUEUE_NAME,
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
                    "[ai-svc] Security event received:",
                    data.eventType
                );

                await onMessage(data);

                channel.ack(msg);
            } catch (error) {
                console.error(
                    "[ai-svc] Security event processing failed:",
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

    connection.on(
        "error",
        (error) => {
            console.error(
                "[ai-svc] Security consumer RabbitMQ error:",
                error.message
            );
        }
    );

    connection.on(
        "close",
        () => {
            console.log(
                "[ai-svc] Security consumer RabbitMQ connection closed"
            );
        }
    );
}

module.exports = {
    startSecurityConsumer
};