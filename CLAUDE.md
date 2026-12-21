# Claude Code instructions

This repository was first set up for Codex. Claude Code follows the same rules,
which live in AGENTS.md and are imported here:

@AGENTS.md

## Notes for Claude Code

- Read OVERLOAD.md, Overload-V2-V3.md, docs/engine-v2.md, README.md and STATUS.md
  before making changes, as AGENTS.md asks.
- Use Node 24 (`node -v` should print v24.x) and install with `npm ci`, never
  `npm install`, so package-lock.json stays unchanged.
- Checks to run before calling work done: `npm run typecheck`, `npm run lint`,
  `npm test`, `npm run build`, then the Playwright suite against a production
  preview:
  ```sh
  npx vite preview --port 4192 --strictPort &
  PREVIEW_URL=http://localhost:4192 npm run test:e2e -- --workers=2
  ```
  For the optional service, follow server/README.md and run
  `node --test server/*.test.mjs` against a hosted build.
- Playwright uses `/usr/bin/chromium` when it exists (see playwright.config.ts).
- Git: AGENTS.md says not to push, merge or deploy. In Claude Code cloud
  sessions, commit and push only to the session's own `claude/...` working
  branch, and only when the user asks. Never push to `main`, never merge,
  never deploy.
- 21st.dev is set up for this project only, through the hosted MCP server in
  .mcp.json. Its key comes from the `API_KEY_21ST` environment variable. It is
  an optional design helper for development only. The app itself must keep
  working with no MCP server, API key or external service, as OVERLOAD.md
  requires. Never write real keys into files.
- Never commit credentials, databases, `.env` files or student records.
