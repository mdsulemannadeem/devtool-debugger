import amqp from "amqplib";

import {
    RABBITMQ_URL
} from "../config/env.js";



import {
    log,
    logError
} from "../utils/logger.js";


export async function startConsumer(
    queueName,
    onMessage
) {

    const connection =
        await amqp.connect(
            RABBITMQ_URL
        );

    const channel =
        await connection.createChannel();


    // ------------------------------------
    // Queue
    // ------------------------------------

    await channel.assertQueue(
        queueName,
        {
            durable: true
        }
    );


    // Maximum 10 unacknowledged messages
    channel.prefetch(10);


    log(
        `Listening on queue: ${queueName}`
    );


    // ------------------------------------
    // Consume
    // ------------------------------------

    channel.consume(
        queueName,
        async (msg) => {

            if (!msg) {
                return;
            }


            try {

                const data =
                    JSON.parse(
                        msg.content.toString()
                    );


                log(
                    "RabbitMQ event received:",
                    data.eventType || data.type
                );


                await onMessage(data);


                // Message successfully processed
                channel.ack(msg);

            } catch (error) {

                logError(
                    "Failed to process message:",
                    error.message
                );


                // Put message back into queue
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

            logError(
                "RabbitMQ connection error:",
                error.message
            );

        }
    );


    connection.on(
        "close",
        () => {

            logError(
                `RabbitMQ connection closed: ${queueName}`
            );

        }
    );
}