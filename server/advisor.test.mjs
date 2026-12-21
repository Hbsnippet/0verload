import test from "node:test";
import assert from "node:assert/strict";
import { advise } from "./advisor.mjs";

const config = {
  endpoint: "https://example.invalid/review",
  model: "local-fixture",
};
const snapshot = { demand: 1000, errors: 0, p95: 80, queued: 0 };

test("advisor sends only validated aggregate fields and accepts supported issues", async (t) => {
  const outbound = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url.href, config.endpoint);
    assert.equal(options.redirect, "error");
    const { messages } = JSON.parse(options.body);
    assert.deepEqual(JSON.parse(messages[1].content), {
      ...snapshot,
      queued: 10,
    });
    return Response.json({
      choices: [{ message: { content: JSON.stringify({ issue: "backlog" }) } }],
    });
  });
  await assert.rejects(advise(config, { ...snapshot, name: "private" }));
  await assert.rejects(
    advise({ ...config, endpoint: "http://example.invalid" }, snapshot),
  );
  assert.equal(outbound.mock.callCount(), 0);
  assert.equal(
    (await advise(config, { ...snapshot, queued: 10 })).issue,
    "backlog",
  );
  assert.equal(outbound.mock.callCount(), 1);
});

test("advisor rejects malformed, extraneous and ungrounded provider output", async (t) => {
  const replies = [
    "not JSON",
    '{"issue":"baseline","extra":true}',
    '{"issue":"loss"}',
    '{"issue":"latency"}',
    '{"issue":"backlog"}',
  ];
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ choices: [{ message: { content: replies.shift() } }] }),
  );
  for (let i = 0; i < 5; i++) await assert.rejects(advise(config, snapshot));
  assert.equal(replies.length, 0);
});
