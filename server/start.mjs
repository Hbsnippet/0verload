import { service } from "./service.mjs";
import { readFile } from "node:fs/promises";
const { OVERLOAD_USERS, OVERLOAD_DB, AI_ENDPOINT, AI_KEY, AI_MODEL } =
  process.env;
if (!OVERLOAD_USERS || !OVERLOAD_DB)
  throw Error(
    "Set OVERLOAD_USERS and OVERLOAD_DB to private paths outside the project",
  );
process.umask(0o077);
let app;
try {
  const users = JSON.parse(await readFile(OVERLOAD_USERS, "utf8"));
  const ai =
    AI_ENDPOINT && AI_KEY && AI_MODEL
      ? { endpoint: AI_ENDPOINT, key: AI_KEY, model: AI_MODEL }
      : undefined;
  app = service({ users, database: OVERLOAD_DB, ai });
} catch {
  throw Error(
    "Invalid service configuration. Check the identity list and SQLite path.",
  );
}
app.listen(4317, "127.0.0.1", () =>
  console.log("Overload service listening on loopback port 4317"),
);
