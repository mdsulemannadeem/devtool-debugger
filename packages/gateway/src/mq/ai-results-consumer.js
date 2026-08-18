import amqp from "amqplib";

import {
    RABBITMQ_URL
} from "../config/env.js";

const RESULT_QUEUE_NAME =
    "ai-results";


export async function startAIResultsConsumer(
    io
) {

    const connection =
        await amqp.connect(
            RABBITMQ_URL
        );


    const channel =
        await connection.createChannel();


    await channel.assertQueue(
        RESULT_QUEUE_NAME,
        {
            durable: true
        }
    );


    console.log(
        `[gateway] Listening on queue: ${RESULT_QUEUE_NAME}`
    );


    channel.consume(
        RESULT_QUEUE_NAME,

        (msg) => {

            if (!msg) {
                return;
            }


            try {

                const data =
                    JSON.parse(
                        msg.content.toString()
                    );


                console.log(
                    "[gateway] AI result received:",
                    data.eventType,
                    data.errorId ||
                    data.correlationId
                );


                // =================================
                // PERFORMANCE REPORT
                // =================================

                if (
                    data.eventType ===
                    "AI_PERFORMANCE_REPORT"
                ) {

                    console.log(
                        "[gateway] Performance AI result received"
                    );


                    io.emit(
                        "AI_PERFORMANCE_REPORT",
                        data
                    );


                    channel.ack(msg);

                    return;
                }


                // =================================
                // OTHER AI RESULTS
                // =================================

                io.emit(
                    data.eventType,
                    data
                );


                channel.ack(msg);

            } catch (error) {

                console.error(
                    "[gateway] AI result error:",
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