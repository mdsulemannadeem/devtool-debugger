import { log } from "../utils/logger.js";


export function broadcastEvent(
    io,
    event
) {

    const eventType =
        event.eventType ||
        event.type ||
        "EVENT";


    // ------------------------------------
    // Network events
    // ------------------------------------

    if (
        eventType === "NETWORK_REQUEST" ||
        eventType === "NETWORK_RESPONSE"
    ) {

        const payload = {

            eventType,

            correlationId:
                event.correlationId,

            timestamp:
                event.timestamp,

            ...event.data
        };


        log(
            "Broadcasting NETWORK_EVENT:",
            eventType
        );


        io.emit(
            "NETWORK_EVENT",
            payload
        );


        return;
    }


    // ------------------------------------
    // Error event
    // ------------------------------------

    if (
        eventType === "ERROR_EVENT" ||
        eventType === "FAILED_REQUEST"
    ) {

        const payload = {

            eventType,

            correlationId:
                event.correlationId,

            timestamp:
                event.timestamp,

            ...event.data
        };


        log(
            "Broadcasting ERROR_EVENT:",
            eventType
        );


        io.emit(
            "ERROR_EVENT",
            payload
        );


        return;
    }


    // ------------------------------------
    // Unknown event
    // ------------------------------------

    log(
        "Unknown event type:",
        eventType
    );
}