import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { service, digest } from "./service.mjs";
import { preset } from "../src/templates/index.ts";

const graph = preset();
async function setup(t) {
  let time = Date.now();
  const keys = ["alice", "bryn", "caro", "dino"].map(() =>
    randomBytes(32).toString("hex"),
  );
  const users = keys.map((k, i) => ({
    alias: ["alice", "bryn", "caro", "dino"][i],
    teacher: i === 0,
    moderator: i === 3,
    hash: digest(k),
  }));
  const app = service({ users, now: () => time });
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  t.after(() => app.close());
  const url = "http://127.0.0.1:" + app.address().port;
  async function rpc(i, op, data = {}, code = 200) {
    const r = await fetch(url + "/api/" + op, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer " + keys[i],
      },
      body: JSON.stringify(data),
    });
    const json = await r.json();
    assert.equal(r.status, code, op + " " + JSON.stringify(json));
    return json;
  }
  return { rpc, tick: (ms) => (time += ms) };
}
test("requires configured identities and validates messages", async (t) => {
  assert.throws(() => service({ users: [] }));
  const { rpc } = await setup(t);
  await rpc(-1, "me", {}, 401);
  await rpc(0, "create", { graph: { ...graph, rate: -1 } }, 400);
  await rpc(0, "create", { graph, other: true }, 400);
  await rpc(0, "create", { graph, x: "a".repeat(132000) }, 413);
  await rpc(
    0,
    "advice",
    { summary: { demand: 1, errors: 0, p95: null, queued: 0 }, optIn: true },
    403,
  );
  await rpc(
    0,
    "advice",
    { summary: { demand: 1, errors: 0, p95: null, queued: 0 }, optIn: false },
    400,
  );
  for (let i = 0; i < 180; i++) await rpc(3, "me");
  await rpc(3, "me", {}, 429);
});
test("single use, expiry, isolation, roles, revisions, revoke and presence", async (t) => {
  const { rpc, tick } = await setup(t);
  const { id } = await rpc(0, "create", { graph });
  const poll = { id, cursor: [50, 40], revision: 10 };
  await rpc(1, "poll", poll, 403);
  const { invite } = await rpc(0, "invite", { id, role: "viewer" });
  await rpc(1, "join", { invite });
  await rpc(2, "join", { invite }, 403);
  await rpc(1, "invite", { id, role: "editor" }, 403);
  await rpc(1, "commit", { id, revision: 0, graph }, 403);
  const stale = await rpc(0, "invite", { id, role: "editor" });
  tick(601000);
  await rpc(2, "join", stale, 403);
  await rpc(2, "join", await rpc(0, "invite", { id, role: "editor" }));
  await rpc(2, "commit", { id, revision: 0, graph });
  await rpc(0, "commit", { id, revision: 0, graph }, 409);
  assert.equal((await rpc(1, "poll", poll)).revision, 1);
  assert.equal((await rpc(0, "poll", poll)).people.length, 2);
  tick(6000);
  assert.equal((await rpc(0, "poll", poll)).people.length, 1);
  await rpc(0, "revoke", { id, alias: "caro" });
  await rpc(2, "poll", poll, 403);
});
test("template attribution, permissions, moderation, search and version updates", async (t) => {
  const { rpc } = await setup(t);
  const { id } = await rpc(0, "publish", { graph });
  await rpc(1, "publish", { id, graph }, 403);
  await rpc(0, "publish", { id, graph: { ...graph, name: "Example" } });
  const items = await rpc(2, "find", { query: "exam" });
  assert.deepEqual(items, [
    { id, owner: "alice", name: "Example", version: 2 },
  ]);
  assert.equal((await rpc(2, "fork", { id })).graph.name, "Example");
  await rpc(2, "unpublish", { id }, 403);
  await rpc(2, "report", { id, reason: "review" });
  await rpc(2, "reports", {}, 403);
  assert.equal((await rpc(3, "reports")).length, 1);
  await rpc(3, "unpublish", { id });
  await rpc(2, "fork", { id }, 404);
  const fresh = await rpc(0, "publish", { graph });
  await rpc(0, "unpublish", { id: fresh.id });
});
test("private assignment boundaries", async (t) => {
  const { rpc } = await setup(t);
  const assignment = { alias: "bryn", challenge: "Save the database" };
  await rpc(2, "assign", assignment, 403);
  const { id } = await rpc(0, "assign", assignment);
  assert.deepEqual(await rpc(2, "tasks"), []);
  await rpc(2, "submit", { id, graph }, 403);
  await rpc(1, "submit", { id, graph });
  await rpc(1, "result", { id }, 403);
  await rpc(3, "result", { id }, 403);
  assert.equal((await rpc(0, "result", { id })).graph.name, graph.name);
});
