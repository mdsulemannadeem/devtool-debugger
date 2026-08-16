import dotenv from "dotenv";
dotenv.config();

export const PORT = process.env.PORT || 8083;
export const RABBITMQ_URL = process.env.RABBITMQ_URL || "amqp://localhost:5672";
export const QUEUE_NAME = process.env.QUEUE_NAME || "network-events";
export const ERROR_QUEUE_NAME = process.env.ERROR_QUEUE_NAME || "error-events";