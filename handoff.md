# Overload handoff

Start with [project conventions](AGENTS.md), [current status](STATUS.md) and [design guide](docs/design.md). Use Node 24 and `npm ci`. Keep edits on a working branch. Pushing to main triggers Cloudflare.

The live workspace includes touch editing, dashboard history, incident replay and neutral themes. The [engine guide](docs/engine.md) describes simulation assumptions. Current media is under `docs/media`. Historical notes are recoverable from commit `1430f72`.

The cleanup moved the briefs, grouped the media and removed stale styles. Preserve older graph imports and the opt-in hosted service. Physical phones, Safari and Firefox still need manual verification.

The README now describes the current product and links to the live playground. Local links and all 61 tests passed. GitHub About metadata still needs repository administration access.

- Guided learning draft connects Blank, the introductory lesson and the practice lab. Lesson worker runs baseline, surge and cache on one isolated engine. Next verify engine results, first-run layout and the handoff to grading.

- First interaction pass completed at 1440, 390 and 320 pixels. A wrong prediction led to the database explanation. The cache cleared the queue and the first practice challenge reached 100/100. Moved the lesson controls into a sticky footer for shorter screens, added everyday challenge examples and optional canvas pointers after two hints.

- Guided learning ready for local review on guided-learning. Blank now includes manual wiring prompts. Final checks passed for type checking, lint, static and hosted builds, 37 unit tests, 9 service tests and 21 Chromium workflows. Reviewed the guided path through a 100/100 grade on 1440px desktop and 390px and 320px simulated phones in both themes across the set. Next validate with first-time users and physical phones. No push, merge or deployment.

- Added a node-specific Edit and Delete dialog for right-click and stationary presses. Direct taps still use the inspector. Pending production gesture tests and visual review.

- Node actions verified. A release click after a long press is ignored so the sheet stays open. Reviewed desktop and 390px touch screenshots. Chromium covered tap, drag, hold, right-click, dismissal, targeted Edit/Delete and Undo. Passed type checking, lint, static and hosted builds, 37 unit tests, 9 service tests and 23 production browser tests. Next check physical iOS and Android devices. Changes remain local on guided-learning.

- Live route insertion and automatic API pools implemented. Three engine tests passed for in-flight accounting, balanced routing, failover, pool reuse and valid route choices. Canvas integration pending.

- Wired up preview from the library, wire click and drag-and-drop. Verified desktop and 360px emulated touch insertion and undo. Added guidance for existing pools. Full checks pending.

- Live routing complete locally. Typecheck, lint, static and hosted builds, 40 unit tests, 9 service tests and 26 production Chromium tests passed. Reviewed light desktop and dark 360px phone screenshots. Physical mobile validation remains open. Manual scale is immediate, with no readiness checks or gradual rollout. No push or deployment.

- Added a Star link to the GitHub repository in the top bar, icon-only from 701 to 1279 pixels and in the workspace menu on phones. It is a plain link and makes no request to GitHub until clicked, so there is no live star count.
