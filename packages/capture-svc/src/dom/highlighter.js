const DEFAULT_HIGHLIGHT_CONFIG = {
    showInfo: true,
    contentColor: { r: 239, g: 68, b: 68, a: 0.28 },
    paddingColor: { r: 251, g: 146, b: 60, a: 0.22 },
    borderColor: { r: 250, g: 204, b: 21, a: 0.75 },
    marginColor: { r: 168, g: 85, b: 247, a: 0.18 }
};

function highlightNodeParams(node) {
    const params = { highlightConfig: DEFAULT_HIGHLIGHT_CONFIG };
    if (Number.isFinite(node?.nodeId)) params.nodeId = node.nodeId;
    else if (Number.isFinite(node?.backendNodeId)) params.backendNodeId = node.backendNodeId;
    else throw new TypeError("A nodeId or backendNodeId is required to highlight a node");
    return params;
}

function paintRectsParams(enabled) {
    return { result: Boolean(enabled) };
}

module.exports = { DEFAULT_HIGHLIGHT_CONFIG, highlightNodeParams, paintRectsParams };
