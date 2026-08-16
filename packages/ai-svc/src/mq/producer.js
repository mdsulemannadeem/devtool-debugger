const amqp = require("amqplib");

const {
    RABBITMQ_URL,
    RESULT_QUEUE_NAME
} = require("../config/env");

let channel = null;

async function connectProducer() {

    const connection =
        await amqp.connect(RABBITMQ_URL);

    channel =
        await connection.createChannel();

    await channel.assertQueue(
        RESULT_QUEUE_NAME,
        {
            durable: true
        }
    );

    console.log(
        `[ai-svc] Result queue ready: ${RESULT_QUEUE_NAME}`
    );

    return connection;
}

function publishAIResult(result) {

    if (!channel) {
        throw new Error(
            "AI result producer not connected"
        );
    }

    channel.sendToQueue(
        RESULT_QUEUE_NAME,
        Buffer.from(JSON.stringify(result)),
        {
            persistent: true,
            contentType: "application/json"
        }
    );
}

function publishAIStreamChunk(
    errorId,
    chunk
) {

    publishAIResult({
        eventType: "AI_EXPLANATION_CHUNK",

        errorId,

        chunk,

        timestamp: Date.now()
    });
}

function publishAIExplanationDone(
    errorId
) {

    publishAIResult({
        eventType: "AI_EXPLANATION_DONE",

        errorId,

        timestamp: Date.now()
    });
}

module.exports = {
    connectProducer,
    publishAIResult,
    publishAIStreamChunk,
    publishAIExplanationDone
};