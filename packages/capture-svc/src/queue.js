const amqp = require("amqplib");
const RABBITMQ_URL =
    process.env.RABBITMQ_URL ||
    "amqp://devtools:devtools123@localhost:5672";

const NETWORK_QUEUE_NAME = "network-events";
const ERROR_QUEUE_NAME = "error-events";
const PERF_QUEUE_NAME = "perf-events";
const STORAGE_QUEUE_NAME = "storage-events";
const COOKIE_QUEUE_NAME = "cookie-events";
const SECURITY_QUEUE_NAME = "security-events";
const REPORT_NETWORK_QUEUE_NAME = "report-network-events";
const REPORT_ERROR_QUEUE_NAME = "report-error-events";
const REPORT_PERF_QUEUE_NAME = "report-perf-events";
const REPORT_SECURITY_QUEUE_NAME = "report-security-events";

let channel = null;

async function connectQueue() {
    const connection = await amqp.connect(RABBITMQ_URL);

    channel = await connection.createChannel();

    await channel.assertQueue(NETWORK_QUEUE_NAME, {
        durable: true
    });

    await channel.assertQueue(ERROR_QUEUE_NAME, {
        durable: true
    });
    await channel.assertQueue(
    PERF_QUEUE_NAME,
    {
        durable: true
    }
);
    await channel.assertQueue(STORAGE_QUEUE_NAME, {
        durable: true
    });
    await channel.assertQueue(COOKIE_QUEUE_NAME, { durable: true });
    await channel.assertQueue(SECURITY_QUEUE_NAME, { durable: true });
    await channel.assertQueue(REPORT_NETWORK_QUEUE_NAME, { durable: true });
    await channel.assertQueue(REPORT_ERROR_QUEUE_NAME, { durable: true });
    await channel.assertQueue(REPORT_PERF_QUEUE_NAME, { durable: true });
    await channel.assertQueue(REPORT_SECURITY_QUEUE_NAME, { durable: true });

    console.log(
        `RabbitMQ queues are ready: "${NETWORK_QUEUE_NAME}", "${ERROR_QUEUE_NAME}", "${PERF_QUEUE_NAME}", "${SECURITY_QUEUE_NAME}"`
    );

    connection.on("error", (error) => {
        console.error(
            "RabbitMQ connection error:",
            error.message
        );
    });

    connection.on("close", () => {
        console.log("RabbitMQ connection closed");
        channel = null;
    });
}

function publishToQueue(queueName, event) {
    if (!channel) {
        console.warn(
            "RabbitMQ channel not ready"
        );

        return false;
    }

    return channel.sendToQueue(
        queueName,
        Buffer.from(JSON.stringify(event)),
        {
            persistent: true,
            contentType: "application/json"
        }
    );
}

function publishNetworkEvent(event) {
    const published = publishToQueue(NETWORK_QUEUE_NAME, event);
    publishToQueue(REPORT_NETWORK_QUEUE_NAME, event);
    return published;
}

function publishErrorEvent(event) {
    const published = publishToQueue(ERROR_QUEUE_NAME, event);
    publishToQueue(REPORT_ERROR_QUEUE_NAME, event);
    return published;
}

function publishPerformanceEvent(event) {
    const published = publishToQueue(PERF_QUEUE_NAME, event);
    publishToQueue(REPORT_PERF_QUEUE_NAME, event);
    return published;
}

function publishPerfEvent(event) {
    return publishPerformanceEvent(event);
}

function publishStorageEvent(event) {
    return publishToQueue(STORAGE_QUEUE_NAME, event);
}

function publishCookieEvent(event) {
    return publishToQueue(COOKIE_QUEUE_NAME, event);
}

function publishSecurityEvent(event) {
    const published = publishToQueue(SECURITY_QUEUE_NAME, event);
    publishToQueue(REPORT_SECURITY_QUEUE_NAME, event);
    return published;
}

module.exports = {
    connectQueue,
    publishNetworkEvent,
    publishErrorEvent,
    publishPerformanceEvent,
    publishPerfEvent,
    publishStorageEvent,
    publishCookieEvent,
    publishSecurityEvent,
    NETWORK_QUEUE_NAME,
    ERROR_QUEUE_NAME,
    PERF_QUEUE_NAME,
    STORAGE_QUEUE_NAME,
    COOKIE_QUEUE_NAME,
    SECURITY_QUEUE_NAME,
    REPORT_NETWORK_QUEUE_NAME,
    REPORT_ERROR_QUEUE_NAME,
    REPORT_PERF_QUEUE_NAME,
    REPORT_SECURITY_QUEUE_NAME
};
