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
