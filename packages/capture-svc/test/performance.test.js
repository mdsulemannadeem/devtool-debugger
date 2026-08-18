const test = require("node:test");
const assert = require("node:assert/strict");

const { normalizePerformanceEvent } = require("../src/performance");
const { publishPerformanceEvent, PERF_QUEUE_NAME } = require("../src/queue");

test("normalizePerformanceEvent produces the canonical performance payload", () => {
  const event = normalizePerformanceEvent({
    tabId: 123,
    url: "https://example.com",
    timestamp: 1787000000000,
    metrics: {
      lcp: 1234.5,
      inp: 120,
      cls: 0.04,
    },
  });

  assert.equal(event.type, "PERFORMANCE_EVENT");
  assert.equal(event.tabId, 123);
  assert.equal(event.url, "https://example.com");
  assert.deepEqual(event.metrics, {
    lcp: 1234.5,
    inp: 120,
    cls: 0.04,
  });
});

test("queue exports the performance queue API required by the pipeline", () => {
  assert.equal(typeof publishPerformanceEvent, "function");
  assert.equal(PERF_QUEUE_NAME, "perf-events");
});
