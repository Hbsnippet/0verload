# Review evidence

The before and after pairs use the baseline API, seed 42, 1,000 reads/s, the same explicit Fit command and the real worker at 2,000 simulated ms. For repeatability, scripts/review.mjs steps the worker clock by 100 ms per callback and stops delivery at two seconds. No rates or chart samples are supplied by the harness. The usable canvas dimensions differ with the new library and transport. Pass 1 captures show the intermediate layout. The 390 and 1920 screenshots use the normal production clock.

- [1366 before](before1366.png) · [1366 after](after1366.png)
- [1440 before](before1440.png) · [1440 after](after1440.png)
- [Phone](390.png) · [Large desktop](1920.png)
- [Gallery](gallery.png) · [Practice](grading.png)
- [Focus replay](demo.mp4) · [Overload](overload.png) · [Recovery](recovered.png)

The video uses a normal browser clock and a Chromium screencast sampled by FFmpeg. The simulated clock is authoritative. Encoding cadence and browser scheduling can change the media duration. Run `node scripts/record.mjs <preview-origin>` on Linux with system Chromium and FFmpeg. The screenshots and video are replaced on each run.

Engine timing from one Node 24 run of `node scripts/profile.mjs` was 670 ms for 2,250 ticks and 450 snapshots, generating 4.5 million logical requests. This runs at 100k from the start and introduces caching, API loss and scale-out. It excludes React, worker messaging, canvas and video encoding.

During the isolated 1280×720 capture, the first and last samples recorded 2,310 animation callbacks over 43.076 wall seconds (53.6 callbacks/s). This measures browser scheduling, not presented frames. The capture target was 24 fps and the encoded duration was 44.42 s. Six main-page JS heap samples ranged from 9.5 to 15.4 MB and ended at 11.1 MB. This excludes worker memory and is not a long-session leak test. While concurrent checks ran in a separate pass, animation callbacks slowed substantially.

## Follow-up sustained traffic check

[Raw samples](soak.jsonl) from `node scripts/soak.mjs` on the static production build. Twelve ten-second intervals at 4× speed covered 494.58 simulated seconds including startup. All 1,237 observed worker snapshots balanced. At the last sample 49,360,980 requests equaled 38,661,241 successes plus 10,693,640 expected overload failures plus 6,099 pending. One worker remained during the run and none after navigating away. No console errors or failed requests were observed.

The first run asserted a flat 100,000 completions per second after restoring a third API. That assertion failed at 99,999. Each API contributes a fractional cache hit count and a miss takes one extra hop. The updated check allows one rounding unit per active API only in this phase, keeps exact checks in the other phases and reconciles successes with demand and the change in pending work. The engine regression also checks exact one-second accounting across ten consecutive windows. No simulated values were adjusted.

Page heap after forced collection ranged from 6.51 to 7.49 MB (decimal). The final three samples after restoring the third API were 7.41, 7.49 and 7.46 MB. The topology changed during testing. These readings exclude the separate worker heap and do not rule out slower leaks. Do not compare them directly to uncollected video-capture samples.
