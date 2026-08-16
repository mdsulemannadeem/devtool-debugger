import amqp from "amqplib";
import { RABBITMQ_URL } from "../config/env.js";

const AI_REQUEST_QUEUE = "ai-requests";

let channel = null;

export async function connectProducer() {

    const connection =
        await amqp.connect(RABBITMQ_URL);

    channel =
        await connection.createChannel();

    await channel.assertQueue(
        AI_REQUEST_QUEUE,
        {
            durable: true
        }
    );

    console.log(
        `[gateway] Queue ready: ${AI_REQUEST_QUEUE}`
    );

    return connection;
}

export function publishAIRequest(data) {

    if (!channel) {

        throw new Error(
            "Gateway RabbitMQ producer not connected"
        );
    }

    channel.sendToQueue(
        AI_REQUEST_QUEUE,

        Buffer.from(
            JSON.stringify(data)
        ),

        {
            persistent: true,
            contentType: "application/json"
        }
    );

    console.log(
        "[gateway] AI request published:",
        data.errorId
    );
}