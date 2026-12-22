# Overload handoff

Start with [project conventions](AGENTS.md), [current status](STATUS.md) and [design guide](docs/design.md). Use Node 24 and `npm ci`. Keep edits on a working branch. Pushing to main triggers Cloudflare.

The live workspace includes touch editing, dashboard history, incident replay and neutral themes. The [engine guide](docs/engine.md) describes simulation assumptions. Current media is under `docs/media`. Historical notes are recoverable from commit `1430f72`.

The cleanup moved the briefs, grouped the media and removed stale styles. Preserve older graph imports and the opt-in hosted service. Physical phones, Safari and Firefox still need manual verification.

The README now describes the current product and links to the live playground. Local links and all 61 tests passed. GitHub About metadata still needs repository administration access.
