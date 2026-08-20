const test = require("node:test");
const assert = require("node:assert/strict");

const { normalizeSlowElements } = require("../src/dom/slow-elements");
const { highlightNodeParams } = require("../src/dom/highlighter");
const { normalizeInspectedNode } = require("../src/dom/inspector");

test("normalizes serialisable slow-element payloads", () => {
    const elements = normalizeSlowElements({
        elements: [
            { selector: "main", nodeId: 42, rect: { x: 1, y: 2, width: 30, height: 40 } },
            { selector: "main", nodeId: 42, rect: { x: 1, y: 2, width: 30, height: 40 } },
            { selector: "bad", rect: { x: 0 } }
        ]
    });
    assert.equal(elements.length, 1);
    assert.equal(elements[0].nodeId, 42);
    assert.equal(elements[0].reason, "slow-render");
});

test("creates safe CDP highlight parameters", () => {
    assert.equal(highlightNodeParams({ backendNodeId: 88 }).backendNodeId, 88);
    assert.throws(() => highlightNodeParams({}), /nodeId/);
});

test("normalizes inspected DOM node coordinates", () => {
    const node = normalizeInspectedNode({
        backendNodeId: 12,
        nodeName: "DIV",
        rect: { x: 3, y: 4, width: 20, height: 10 }
    });
    assert.equal(node.nodeName, "DIV");
    assert.deepEqual(node.rect, { x: 3, y: 4, width: 20, height: 10 });
});
