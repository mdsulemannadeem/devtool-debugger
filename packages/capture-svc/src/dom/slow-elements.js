const MAX_SLOW_ELEMENTS = 10;

function isFiniteNumber(value) {
    return typeof value === "number" && Number.isFinite(value);
}

function normalizeRect(rect) {
    if (!rect || !isFiniteNumber(rect.x) || !isFiniteNumber(rect.y) ||
        !isFiniteNumber(rect.width) || !isFiniteNumber(rect.height)) {
        return null;
    }

    return {
        x: rect.x,
        y: rect.y,
        width: Math.max(0, rect.width),
        height: Math.max(0, rect.height)
    };
}

/**
 * Produces the stable, serialisable representation shared by the extension,
 * capture service and DevTools panel.  DOM nodes themselves must never cross
 * the socket boundary; a selector and CDP ids are enough to re-resolve them.
 */
function normalizeSlowElements(data = {}) {
    const seen = new Set();
    const elements = Array.isArray(data.elements) ? data.elements : [];

    return elements
        .map((element) => ({
            selector: typeof element.selector === "string" ? element.selector : "",
            nodeId: isFiniteNumber(element.nodeId) ? element.nodeId : null,
            backendNodeId: isFiniteNumber(element.backendNodeId) ? element.backendNodeId : null,
            name: typeof element.name === "string" ? element.name : "element",
            reason: typeof element.reason === "string" ? element.reason : "slow-render",
            duration: isFiniteNumber(element.duration) ? element.duration : null,
            rect: normalizeRect(element.rect)
        }))
        .filter((element) => {
            const key = element.backendNodeId || element.nodeId || element.selector;
            if (!key || seen.has(key) || !element.rect) return false;
            seen.add(key);
            return true;
        })
        .slice(0, MAX_SLOW_ELEMENTS);
}

module.exports = { MAX_SLOW_ELEMENTS, normalizeRect, normalizeSlowElements };
