import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomUUID, randomBytes } from "node:crypto";
import { z } from "zod";
import { documentSchema } from "../src/schemas/index.ts";
import { advise, summary } from "./advisor.mjs";

export function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}
const id = z.string().uuid();
const text = z.string().trim().min(1).max(64);
const alias = z.string().regex(/^[A-Za-z0-9_-]{1,32}$/);
const hash = z.string().regex(/^[0-9a-f]{64}$/);
const user = z.object({
  alias,
  hash,
  teacher: z.boolean().optional(),
  moderator: z.boolean().optional(),
});
const rev = z.number().int().nonnegative();
const cursor = z
  .tuple([z.number().min(-1e7).max(1e7), z.number().min(-1e7).max(1e7)])
  .nullable();
const variants = {
  me: {},
  rooms: {},
  create: { graph: documentSchema },
  join: { invite: hash },
  invite: { id, role: z.enum(["editor", "viewer"]) },
  revoke: { id, alias },
  poll: { id, cursor, revision: rev },
  commit: { id, graph: documentSchema, revision: rev },
  publish: { id: id.optional(), graph: documentSchema },
  unpublish: { id },
  find: { query: z.string().max(64) },
  fork: { id },
  report: { id, reason: text },
  reports: {},
  dismiss: { id },
  assign: { alias, challenge: text },
  tasks: {},
  submit: { id, graph: documentSchema },
  result: { id },
  advice: { summary, optIn: z.literal(true) },
};
class HttpError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}
function check(ok, code = 403, message = "Access denied") {
  if (!ok) throw new HttpError(code, message);
}

export function service({
  database = ":memory:",
  users,
  ai,
  now = Date.now,
  dist = new URL("../dist/", import.meta.url),
}) {
  const identities = z.array(user).min(1).max(1000).parse(users);
  const directory = new Map(identities.map((u) => [u.hash, u]));
  const names = new Map(identities.map((u) => [u.alias, u]));
  check(
    names.size === identities.length && directory.size === identities.length,
    400,
    "Duplicate identity",
  );
  const db = new DatabaseSync(database);
  db.exec(`CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY,owner TEXT,revision INTEGER,graph TEXT);
 CREATE TABLE IF NOT EXISTS members(room TEXT,alias TEXT,role TEXT,PRIMARY KEY(room,alias));
 CREATE TABLE IF NOT EXISTS invites(hash TEXT PRIMARY KEY,room TEXT,role TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS templates(id TEXT,owner TEXT,version INTEGER,name TEXT,graph TEXT,PRIMARY KEY(id,version));
 CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY,template TEXT,reporter TEXT,reason TEXT,UNIQUE(template,reporter));
 CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY, teacher TEXT, student TEXT, challenge TEXT,graph TEXT);`);
  const one = (sql, ...args) => db.prepare(sql).get(...args);
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  const run = (sql, ...args) => db.prepare(sql).run(...args);
  const transaction = (fn) => {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  };
  const presence = new Map();
  async function action(account, op, body) {
    const who = account.alias;
    check(Object.hasOwn(variants, op), 400, "Unknown operation");
    const parsed = z.strictObject(variants[op]).safeParse(body);
    check(parsed.success, 400, "Invalid message");
    const data = parsed.data,
      { id, graph, revision } = data;
    const role = () =>
      one("SELECT role FROM members WHERE room=? AND alias=?", id, who)?.role;
    const current = () =>
      one(
        "SELECT * FROM templates WHERE id=? ORDER BY version DESC LIMIT 1",
        id,
      );
    switch (op) {
      case "me":
        return {
          alias: who,
          teacher: !!account.teacher,
          moderator: !!account.moderator,
          ai: !!ai,
        };
      case "rooms":
        return all(
          "SELECT room AS id,role,owner,revision FROM members JOIN rooms ON room=id WHERE alias=? LIMIT 100",
          who,
        );
      case "create":
        return transaction(() => {
          check(
            one("SELECT count(*) AS n FROM rooms WHERE owner=?", who).n < 50,
            429,
            "Room limit reached",
          );
          const room = randomUUID();
          run(
            "INSERT INTO rooms VALUES(?,?,0,?)",
            room,
            who,
            JSON.stringify(graph),
          );
          run("INSERT INTO members VALUES(?,?,?)", room, who, "owner");
          return { id: room };
        });
      case "invite": {
        check(role() === "owner");
        run("DELETE FROM invites WHERE expires<=?", now());
        const invite = randomBytes(32).toString("hex");
        run(
          "INSERT INTO invites VALUES(?,?,?,?)",
          digest(invite),
          id,
          data.role,
          now() + 600000,
        );
        return { invite };
      }
      case "join":
        return transaction(() => {
          const key = digest(data.invite),
            ticket = one(
              "SELECT * FROM invites WHERE hash=? AND expires>?",
              key,
              now(),
            );
          check(ticket);
          check(
            !one(
              "SELECT * FROM members WHERE room=? AND alias=?",
              ticket.room,
              who,
            ),
            409,
            "Already a member",
          );
          run("DELETE FROM invites WHERE hash=?", key);
          run(
            "INSERT INTO members VALUES(?,?,?)",
            ticket.room,
            who,
            ticket.role,
          );
          return { id: ticket.room };
        });
      case "revoke":
        return transaction(() => {
          check(role() === "owner" && data.alias !== who);
          run("DELETE FROM members WHERE room=? AND alias=?", id, data.alias);
          run("DELETE FROM invites WHERE room=?", id);
          presence.delete(id + data.alias);
          return {};
        });
      case "poll": {
        const access = role();
        check(access);
        for (const [key, p] of presence)
          if (p.seen < now() - 5000) presence.delete(key);
        presence.set(id + who, {
          id,
          alias: who,
          cursor: data.cursor,
          seen: now(),
        });
        const room = one("SELECT * FROM rooms WHERE id=?", id);
        const members =
          access === "owner"
            ? all("SELECT alias,role FROM members WHERE room=?", id)
            : [];
        return {
          id,
          revision: room.revision,
          role: access,
          members,
          people: [...presence.values()].filter((p) => p.id === id),
          graph:
            room.revision === revision ? undefined : JSON.parse(room.graph),
        };
      }
      case "commit": {
        check(["owner", "editor"].includes(role()));
        check(
          run(
            "UPDATE rooms SET revision=revision+1,graph=? WHERE id=? AND revision=?",
            JSON.stringify(graph),
            id,
            revision,
          ).changes,
          409,
          "Revision changed. Reload the room or keep a local copy.",
        );
        return { revision: revision + 1 };
      }
      case "publish": {
        const prev = id && current();
        if (id) check(prev?.owner === who);
        const key = id || randomUUID(),
          version = (prev?.version || 0) + 1;
        run(
          "INSERT INTO templates VALUES(?,?,?,?,?)",
          key,
          who,
          version,
          graph.name,
          JSON.stringify(graph),
        );
        return { id: key, version };
      }
      case "find":
        return all(
          "SELECT id,owner,name,version FROM templates t WHERE version=(SELECT MAX(version) FROM templates WHERE id=t.id) AND instr(lower(name),lower(?))>0 ORDER BY name LIMIT 100",
          data.query,
        );
      case "fork": {
        const row = current();
        check(row, 404, "Template unavailable");
        return {
          graph: documentSchema.parse(JSON.parse(row.graph)),
          version: row.version,
          owner: row.owner,
        };
      }
      case "unpublish":
        return transaction(() => {
          check(current()?.owner === who || account.moderator);
          run("DELETE FROM templates WHERE id=?", id);
          run("DELETE FROM reports WHERE template=?", id);
          return {};
        });
      case "report":
        check(current());
        run(
          "INSERT OR REPLACE INTO reports VALUES(?,?,?,?)",
          randomUUID(),
          id,
          who,
          data.reason,
        );
        return {};
      case "reports":
        check(account.moderator);
        return all("SELECT * FROM reports LIMIT 100");
      case "dismiss":
        check(account.moderator);
        run("DELETE FROM reports WHERE id=?", id);
        return {};
      case "assign": {
        check(account.teacher && names.has(data.alias) && who !== data.alias);
        const key = randomUUID();
        run(
          "INSERT INTO tasks VALUES(?,?,?,?,NULL)",
          key,
          who,
          data.alias,
          data.challenge,
        );
        return { id: key };
      }
      case "tasks":
        return all(
          "SELECT id,teacher,student,challenge,graph IS NOT NULL AS submitted FROM tasks WHERE student=? OR teacher=? LIMIT 100",
          who,
          who,
        );
      case "submit":
        check(
          run(
            "UPDATE tasks SET graph=? WHERE id=? AND student=?",
            JSON.stringify(graph),
            id,
            who,
          ).changes,
        );
        return {};
      case "result": {
        const row = one(
          "SELECT * FROM tasks WHERE id=? AND teacher=?",
          id,
          who,
        );
        check(account.teacher && row?.graph);
        return { ...row, graph: documentSchema.parse(JSON.parse(row.graph)) };
      }
      case "advice":
        check(ai);
        return await advise(ai, data.summary);
    }
  }
  const limits = new Map();
  function throttle(key, max) {
    const counter = limits.get(key);
    if (!counter || counter.until <= now())
      limits.set(key, { count: 1, until: now() + 60000 });
    else check(++counter.count <= max, 429, "Too many requests");
  }
  const server = createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'",
    );
    const json = (code, obj) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(obj));
    };
    try {
      const path = req.url.split("?")[0];
      if (req.method === "GET") {
        const f = path === "/" ? "index.html" : path.slice(1);
        check(
          /^(index\.html|assets\/[a-zA-Z0-9_.-]+\.(js|css|woff2|svg))$/.test(f),
          404,
          "Not found",
        );
        const content = await readFile(new URL(f, dist));
        res.setHeader(
          "Content-Type",
          {
            js: "text/javascript",
            html: "text/html",
            css: "text/css",
            woff2: "font/woff2",
            svg: "image/svg+xml",
          }[f.split(".").at(-1)],
        );
        return res.end(content);
      }
      check(
        req.method === "POST" &&
          path.startsWith("/api/") &&
          req.headers["content-type"] === "application/json",
        400,
        "Expected JSON POST",
      );
      check(
        !req.headers["sec-fetch-site"] ||
          ["same-origin", "none"].includes(req.headers["sec-fetch-site"]),
      );
      const auth = req.headers.authorization || "";
      const account =
        auth.startsWith("Bearer ") && directory.get(digest(auth.slice(7)));
      if (!account) throttle("anonymous", 60);
      check(account, 401, "Sign in required");
      throttle(account.hash, 180);
      if (path === "/api/advice") throttle(account.hash + "ai", 3);
      let bytes = 0,
        parts = [];
      for await (const part of req) {
        bytes += part.length;
        check(bytes <= 131072, 413, "Payload too large");
        parts.push(part);
      }
      let data;
      try {
        data = JSON.parse(Buffer.concat(parts).toString());
      } catch {
        throw new HttpError(400, "Invalid JSON");
      }
      json(200, await action(account, path.slice(5), data));
    } catch (e) {
      if (!res.headersSent)
        json(e instanceof HttpError ? e.code : 500, {
          error: e instanceof HttpError ? e.message : "Request failed",
        });
    }
  });
  server.on("close", () => db.close());
  server.requestTimeout = 10000;
  return server;
}
