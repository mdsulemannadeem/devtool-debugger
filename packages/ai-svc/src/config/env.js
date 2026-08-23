require("dotenv").config();

if (!process.env.GEMINI_API_KEY) {
    throw new Error(
        "GEMINI_API_KEY is missing"
    );
}

module.exports = {
    GEMINI_API_KEY:
        process.env.GEMINI_API_KEY,

    RABBITMQ_URL:
        process.env.RABBITMQ_URL ||
        "amqp://devtools:devtools123@localhost:5672",

    ERROR_QUEUE_NAME:
        process.env.ERROR_QUEUE_NAME ||
        "error-events",

    SECURITY_QUEUE_NAME:
        process.env.SECURITY_QUEUE_NAME ||
        "security-events",

    RESULT_QUEUE_NAME:
        process.env.RESULT_QUEUE_NAME ||
        "ai-results"
};