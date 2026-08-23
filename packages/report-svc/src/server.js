const http = require("http");
const amqp = require("amqplib");
const { addEvent, snapshot, toMarkdown } = require("./aggregator");

const RABBITMQ_URL =
    process.env.RABBITMQ_URL ||
    "amqp://devtools:devtools123@localhost:5672";

const PORT = Number(process.env.REPORT_PORT || 8084);

const QUEUES = {
    network: "report-network-events",
    errors: "report-error-events",
    performance: "report-perf-events",
    security: "report-security-events"
};

function sendJson(response, statusCode, payload) {
    response.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*"
    });
    response.end(JSON.stringify(payload));
}

function startHttpServer() {
    const server = http.createServer((request, response) => {
        if (request.method === "OPTIONS") {
            response.writeHead(204, {
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "GET, OPTIONS"
            });
            response.end();
            return;
        }

        if (request.method !== "GET") {
            sendJson(response, 405, { error: "Method not allowed" });
            return;
        }

        if (request.url === "/health") {
            sendJson(response, 200, { ok: true });
            return;
        }

        if (request.url === "/report") {
            sendJson(response, 200, snapshot());
            return;
        }

        if (request.url === "/report/markdown") {
            const markdown = toMarkdown(snapshot());
            response.writeHead(200, {
                "Content-Type": "text/markdown; charset=utf-8",
                "Access-Control-Allow-Origin": "*"
            });
            response.end(markdown);
            return;
        }

        sendJson(response, 404, { error: "Not found" });
    });

    server.listen(PORT, () => {
        console.log(`[report-svc] HTTP API running on port ${PORT}`);
    });
}

async function startQueueConsumers() {
    const connection = await amqp.connect(RABBITMQ_URL);
    const channel = await connection.createChannel();

    for (const [category, queueName] of Object.entries(QUEUES)) {
        await channel.assertQueue(queueName, { durable: true });
        await channel.consume(queueName, (message) => {
            if (!message) {
                return;
            }

            try {
                addEvent(
                    category,
                    JSON.parse(message.content.toString())
                );
                channel.ack(message);
            } catch (error) {
                console.error(
                    `[report-svc] Failed to process ${queueName}:`,
                    error.message
                );
                channel.nack(message, false, false);
            }
        });

        console.log(`[report-svc] Listening on ${queueName}`);
    }
}

async function start() {
    await startQueueConsumers();
    startHttpServer();
}

start().catch((error) => {
    console.error("[report-svc] Failed to start:", error);
    process.exit(1);
});