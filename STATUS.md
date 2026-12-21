# Overnight release checklist

Local branch `overnight` from V1 `baeace3`. No push, merge, deployment or provider calls.

| Area | State | Evidence |
| --- | --- | --- |
| V1 baseline | Verified | Node 24, npm ci, typecheck, lint, 7 unit and 6 clean production browser tests. Initial stale Vite 504 resolved by isolated production preview. |
| Library, card details, edge hover and packet rendering | Verified | docs/review, drag/invalid route and 2× DPR zoom tests |
| Responsive inspector, phone placement, keyboard and focus | Verified | Playwright at 390, 1366, 1440 and 1920 widths, touch and Escape smoke check |
| Visual refinement | Implemented | Pass 1 icon hierarchy and mobile dismissal. Pass 2 corrected phone clipping, hover selection reset and drag/inspector interference. |
| Transport, telemetry and replay | Verified | Real 12k / 100k / 60k / 100k completions, equal three-second comparisons and restoration |
| Migration and share links | Verified | Migration, invalid fragment, preview, round trip and preservation tests |
| Full graph export | Verified | PNG, SVG and JSON downloads, escaped labels |
| Scenario gallery | Verified | Search, preview, fault and fork |
| DNS, CDN, gateway | Verified | src/engine/v2.test.ts |
| Limiter, breaker, read retries | Verified | Burst, probe, recovery, accounting and budget tests |
| Autoscaling | Verified | Engine bounds and inspector settings tests |
| Replicas, shards, Kafka | Verified | Routing, skew, expiry and dispatch tests. Model limits in docs/engine-v2.md |
| Regions and sample costs | Verified | Matrix, outage, pricing and reload browser test |
| Challenges and interview | Verified | Five winning and failing fixtures, hidden hint and timer workflow |
| Practice scoring | Verified | Frozen inputs, endpoint checks, zero success and weights |
| Incident and postmortem | Verified | Trigger, impact and recovery in learning workflow |
| Offline advisor | Verified | Isolated comparison, apply and undo |
| Classroom files | Verified | Local assignment round trip and result download |
| Hosted rooms | Verified locally | Node service tests plus two browser contexts, revision conflict and revocation |
| Template exchange | Verified at service layer | Publication, attribution, version, search, permissions and moderation tests |
| Hosted classroom | Verified at service layer | Private submission and role isolation tests |
| AI adapter | Implemented, external verification pending | Disabled by default. No credentials configured or provider requests made. |
| Final static gates | Verified | Typecheck, lint, 32 Vitest tests, production build and 9 Playwright tests passed. Dependency directive warnings during bundling. |

Next action for review is to play docs/review/demo.mp4 and compare the baseline and final captures. See server/README.md for optional private configuration. Cross-browser, physical device, live provider and deployment testing remain outside this run.
