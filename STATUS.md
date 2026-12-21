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
| Template exchange | Verified in browser and service | Publication, attribution, version, search, permissions and moderation tests |
| Hosted classroom | Verified in browser and service | Private submission and role isolation tests |
| AI adapter | Offline contract verified, external verification pending | Disabled by default. No credentials configured or provider requests made. |
| Final static gates | Verified | Typecheck, lint, 35 Vitest tests, production build and 9 Playwright tests passed. Dependency directive warnings during bundling. |

Review media is in [docs/review](docs/review/README.md). See server/README.md for optional private configuration. Cross-browser, physical device, live provider and deployment testing remain outside this run.

## Follow-up audit from 8f894a4

- Hosted exchange and classroom verified in two Chromium contexts with ephemeral identities. Added coverage in server/browser.test.mjs.
- AI adapter verified offline with intercepted fetch responses, including invalid output and unsupported diagnoses. Live provider remains untested.
- DNS with database roles fixed. A new regression reproduced cross-region reads before TTL expiry and passed after restricting role routing to selected destinations.
- Both production builds passed. Nine static Chromium and nine hosted tests passed, including remote cursor visibility. Firefox and WebKit downloads were denied by the cloud network (HTTP 403).
- Sustained load verified · 49,360,980 generated requests balanced across 1,237 observed snapshots. One worker during simulation and zero after navigation. See [raw samples](docs/review/soak.jsonl) and the rounding analysis in the review notes.
- Next external verification · use a runner with Playwright Firefox and WebKit binaries and physical devices. Keep the provider disabled unless separately authorized.
