const { normalizeRect } = require("./slow-elements");

function normalizeInspectedNode(data = {}) {
    return {
        nodeId: Number.isFinite(data.nodeId) ? data.nodeId : null,
        backendNodeId: Number.isFinite(data.backendNodeId) ? data.backendNodeId : null,
        nodeName: typeof data.nodeName === "string" ? data.nodeName : "",
        localName: typeof data.localName === "string" ? data.localName : "",
        selector: typeof data.selector === "string" ? data.selector : "",
        rect: normalizeRect(data.rect)
    };
}

module.exports = { normalizeInspectedNode };
