const test = require("node:test");
const assert = require("node:assert/strict");

const { buildErrorKey, groupErrorEvent } = require("../src/error-dedupe");

const makeErrorEvent = (overrides = {}) => ({
    type: "ERROR_EVENT",
    tabId: 101,
    timestamp: 1700000000,
    message: "TypeError: Cannot read properties of undefined",
    stack: "Error\n    at test.js:10:5\n    at app.js:20:1",
    url: "https://example.com/app.js",
    ...overrides,
});

test("buildErrorKey normalizes stack and message for deduplication", () => {
    const first = makeErrorEvent();
    const second = makeErrorEvent({
        stack: "Error\n    at test.js:10:5\n    at app.js:20:1",
    });

    assert.equal(buildErrorKey(first), buildErrorKey(second));
    assert.match(buildErrorKey(first), /^error:/);
});

test("groupErrorEvent groups the same stack and increments count", () => {
    const state = new Map();

    const first = groupErrorEvent(state, makeErrorEvent());
    const second = groupErrorEvent(state, makeErrorEvent({ timestamp: 1700000001 }));

    assert.equal(first.count, 1);
    assert.equal(second.count, 2);
    assert.equal(second.groupKey, first.groupKey);
    assert.equal(second.message, first.message);
});
