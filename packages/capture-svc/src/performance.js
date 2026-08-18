function normalizePerformanceEvent(event) {
    return {
        type: "PERFORMANCE_EVENT",

        tabId: event.tabId ?? null,

        url: event.url ?? "",

        timestamp:
            event.timestamp ??
            Date.now(),

        metrics: {
            lcp:
                event.metrics?.lcp ?? null,

            inp:
                event.metrics?.inp ?? null,

            cls:
                event.metrics?.cls ?? 0
        }
    };
}

module.exports = {
    normalizePerformanceEvent
};