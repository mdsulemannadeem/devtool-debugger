function normalizeErrorValue(value) {
    if (typeof value !== "string") {
        return "";
    }

    return value
        .replace(/\r\n/g, "\n")
        .replace(/\s+/g, " ")
        .trim();
}

function buildErrorKey(event) {
    const message = normalizeErrorValue(
        event.message || event.exception?.text || ""
    );
    const stack = normalizeErrorValue(
        event.stack || event.exception?.stack || ""
    );
    const url = normalizeErrorValue(
        event.url || event.exception?.url || ""
    );

    const signature = stack || message || url || "unknown-error";

    return `error:${signature}`;
}

function groupErrorEvent(state, event) {
    const normalizedEvent = {
        type: "ERROR_EVENT",
        tabId: event.tabId ?? null,
        message: event.message || event.exception?.text || "Unknown error",
        url: event.url || event.exception?.url || "",
        stack: event.stack || event.exception?.stack || "",
        source: event.source || "javascript",
        timestamp: event.timestamp ?? Date.now() / 1000,
        lineNumber: event.lineNumber ?? null,
        columnNumber: event.columnNumber ?? null,
    };

    const groupKey = buildErrorKey(normalizedEvent);
    const existing = state.get(groupKey);

    if (existing) {
        const next = {
            ...existing,
            tabId: existing.tabId ?? normalizedEvent.tabId,
            message: existing.message || normalizedEvent.message,
            url: existing.url || normalizedEvent.url,
            source: existing.source || normalizedEvent.source,
            lastSeenAt: normalizedEvent.timestamp,
            count: Number(existing.count || 1) + 1,
        };

        state.set(groupKey, next);
        return next;
    }

    const grouped = {
        ...normalizedEvent,
        groupKey,
        count: 1,
        firstSeenAt: normalizedEvent.timestamp,
        lastSeenAt: normalizedEvent.timestamp,
    };

    state.set(groupKey, grouped);
    return grouped;
}

module.exports = {
    buildErrorKey,
    groupErrorEvent,
};
