import amqp from "amqplib";
import { RABBITMQ_URL } from "../config/env.js";

let channel = null;


const AI_REQUEST_QUEUE = "ai-requests";


const AI_PERFORMANCE_QUEUE =
    "ai-performance-events";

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

    await channel.assertQueue(
        AI_PERFORMANCE_QUEUE,
        {
            durable: true
        }
    );

    console.log(
        "[gateway] Queue ready: ai-requests"
    );

    console.log(
        "[gateway] Queue ready:",
        AI_PERFORMANCE_QUEUE
    );
}


export function publishPerformanceForAI(event) {

    if (!channel) {

        console.error(
            "[gateway] RabbitMQ channel not ready"
        );

        return false;
    }

    return channel.sendToQueue(
        AI_PERFORMANCE_QUEUE,

        Buffer.from(
            JSON.stringify(event)
        ),

        {
            persistent: true,
            contentType: "application/json"
        }
    );
}


export async function connectAiProducer() {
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