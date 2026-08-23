const MAX_EVENTS = 1000;

const events = {
    network: [],
    errors: [],
    performance: [],
    security: []
};

function addEvent(category, event) {
    const bucket = events[category];
    if (!bucket) {
        return;
    }

    bucket.push(event);

    if (bucket.length > MAX_EVENTS) {
        bucket.splice(0, bucket.length - MAX_EVENTS);
    }
}

function snapshot() {
    return {
        generatedAt: new Date().toISOString(),
        summary: {
            network: events.network.length,
            errors: events.errors.length,
            performance: events.performance.length,
            security: events.security.length,
            total: Object.values(events)
                .reduce((total, bucket) => total + bucket.length, 0)
        },
        events: {
            network: [...events.network],
            errors: [...events.errors],
            performance: [...events.performance],
            security: [...events.security]
        }
    };
}

function toMarkdown(report) {
    const lines = [
        "# DevTools Debugger Report",
        "",
        `Generated: ${report.generatedAt}`,
        "",
        "## Summary",
        "",
        "| Category | Count |",
        "| --- | ---: |",
        `| Network | ${report.summary.network} |`,
        `| Errors | ${report.summary.errors} |`,
        `| Performance | ${report.summary.performance} |`,
        `| Security | ${report.summary.security} |`,
        `| Total | ${report.summary.total} |`,
        ""
    ];

    for (const [category, categoryEvents] of Object.entries(report.events)) {
        lines.push(`## ${category[0].toUpperCase()}${category.slice(1)} Events`, "");

        if (categoryEvents.length === 0) {
            lines.push("No events captured.", "");
            continue;
        }

        categoryEvents.forEach((event, index) => {
            lines.push(`### ${index + 1}. ${event.eventType || event.type || "Event"}`, "");
            lines.push("```json", JSON.stringify(event, null, 2), "```", "");
        });
    }

    return lines.join("\n");
}

module.exports = {
    addEvent,
    snapshot,
    toMarkdown
};