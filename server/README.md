# Optional local service

Node 24 runs one HTTP process with built-in SQLite on loopback port 4317. The ordinary Vite build is offline. For the service, run from the project root with a separate private data directory. Use only test identities for development.

1. Run `npm ci` and `VITE_HOSTED=1 npm run build`.
2. Generate a separate random 32-byte access token for each user with a secure local password manager. Use 64 hexadecimal characters and store each token privately. Compute the lowercase SHA-256 digest of the exact token text without a newline. Keep only digests on the server.
3. Set `OVERLOAD_USERS` to a private JSON file outside the repository containing an array of objects. Each needs a unique `alias` (letters, digits, underscore or dash, up to 32 characters) and `hash` (the digest). Optional `teacher` and `moderator` flags grant those roles. Use distinct accounts. Set `OVERLOAD_DB` to an absolute path for SQLite in a private writable directory.
4. Run `node server/start.mjs`. Open the loopback address printed by the service. Press Ctrl/Cmd K, choose Hosted workspace and sign in. Access tokens stay in memory. Sign out before leaving a shared device. The editor still saves documents in browser storage, so use isolated browser profiles.
5. Run `node --test server/*.test.mjs` against the hosted build. Tests use ephemeral identities. Rebuild with `npm run build` for static-only usage.

Owners invite editors or viewers with one-use ten-minute codes. Rooms poll every 900 ms. Owners and editors explicitly commit whole validated graph revisions. The first matching revision wins. Stale or conflicting drafts stay local until the user reloads or leaves. Viewers follow committed graphs. Everyone simulates locally with independent transport and clocks. Cursor coordinates and presence are transient. The room does not provide lockstep simulation.

Exchange publications include labels and are readable by authenticated users of this server. Only publish shareable material. Authors update or withdraw templates. Moderators handle reports. Teachers assign a challenge to an individual alias and review the submitted graph privately. This is practice software, without exam-grade identity or tamper protection.

Optional AI review requires `AI_ENDPOINT` (HTTPS chat completions URL), `AI_MODEL` and `AI_KEY` on the server. The confirmation sends only four aggregate numbers. The response can select a predefined issue backed by those numbers. No provider was contacted during development.

Keep this development server private. Before any external operation, arrange secure identity lifecycle and rotation, TLS, backups, resource limits, retention and deletion policies, monitoring and abuse handling. The current single-process rate limits and polling model do not coordinate across hosts.

To test hosted mode without replacing the static bundle, run the following from the repository root. The browser tests supply their own loopback service, accounts and in-memory database. No provider is needed.

```sh
VITE_HOSTED=1 npx vite build --outDir dist/hosted-test
TEST_DIST="$PWD/dist/hosted-test" node --test server/*.test.mjs
```

This covers revision conflicts, template publishing and moderation, assignment submission and grading in separate browser contexts. The advisor contract tests intercept fetch locally and exercise malformed and unsupported responses. They do not establish compatibility with a live provider.
