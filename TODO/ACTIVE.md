# Active

## The job

Tom, 2026-11-04: the Tizen client is to be, as far as can be done, identical to
the React Native Android TV client, reoriginated rather than recovered from old
builds. `../macha-client-rn-tv` is the reference: read it, never edit it, and
never ask its session to touch the Samsung.

Done in v0.1.0 (2026-11-05): every screen and component ported from the Android
TV client onto DOM primitives; `TizenVideoPlayer` on native HLS in MPEG-TS.
[`docs/architecture.md`](../docs/architecture.md) says what is shared and what
differs.

Decided by Tom, 2026-11-05: books, import and manage are not on the TV
(identify went with manage); letterboxing is correct as drawn.

## On `develop` since v0.1.0 (committed and pushed 2026-12-02)

Typecheck clean, 375 tests, Samsung build green and installed on the set.

- **Core comes from the link** (`file:../macha-ts`, core develop at `fd3e8e3`,
  unreleased and unpushed). Tom chose it to get the skip helpers. Move to the
  core release that carries `d096fc4`, `8b0800f`, `e3edfa9` and `fd3e8e3`
  once it is published; never release this client while linked.
- **Skip intro, recap, credits and preview.** `src/app/useMediaSegments.ts`
  fetches `catalogue.segments(session.mediaId)` once per file; any failure,
  including the 404 from nodes before server 0.97.0, means no button.
  `PlayerScreen.tsx` uses core's `activeSegment` and `segmentSkip` on
  `intent.positionMs`. A skip is `runtime.seek(end_ms)`, and the button hides
  if that returns false. Credits that run to the end offer "Next episode", or
  nothing without one. With the chrome hidden the button stands alone in
  `SKIP_SCOPE`, and OK presses it without bringing the chrome up; with the
  chrome up it sits above the titlebar in the chrome's scope.
  `skipSegmentLabel` in `viewerText.ts`.
- **Per-account stores** (core `5be221e`): `MachaProvider` builds Continue
  Watching and the queue with `sessionManager.username`, rebuilt only when the
  account changes.
- **A refused session ends the admission** (Tom, 2026-12-01): `admissionEnded`
  in `access.ts` adds `refused`, read only once the session is ready, and
  shows sign-in carrying the server's code. `isSignedOut` knows
  `SessionRefusedError`.
- **Session renewal** is core's (`e3edfa9`), live from server 0.98.0 (`PATCH
  /api/v1/session`, 30-day window, `session.max_lifetime_ms` cap of 90 days
  by default). Nothing in this client. Before 0.98.0 a signed-in set meets
  sign-in 30 days after its last sign-in.
- **`needsPipelineKeptWarm`** on `TizenVideoPlayer`, from the pause freeze
  (2026-11-29), with its test. Core reads it.
- The `books` category label is back: core's `SearchCategoryKey` has it.

Next:

- [x] **Skip seen on the set** (2026-12-02, two episodes of one season from
      macha-19, segments from chapters): the intro button appears alone
      bottom right, OK seeks to the segment's end with the chrome hidden and
      plays on, end credits offer "Next episode" and OK opens the following
      episode. Segment times are the container's raw chapter times (macha-19);
      right where the container starts at 0, and a nonzero start is the
      server's to fix, never an offset here.
- [x] **Skip on a mixed cluster.** On 2026-12-02 only one node answered
      segments (0.97.1); dunfaire and inverbeg on 0.96.2 answer `404 endpoint
      not found`. Core `fd3e8e3` (on the link, unpushed) walks on past that
      404; seen on the set with dunfaire preferred, no pin. Segments are
      probed lazily on first use and shared across the cluster (macha-19:
      no background pass; 0.98.0 reprobes every video once and puts times on
      the playback clock).
- [x] Pause for more than 80 s, then resume: played on with no freeze (Tom,
      2026-12-02, an episode on the set; core's keep-warm, and 0.97.0
      reviving a reclaimed pipeline).
- [x] Committed and pushed on Tom's word (2026-12-02).

## Where things stand

- **Git:** `main` and the tag `v0.1.0` are on `7691b6f`; `develop` is ahead of
  them.
- **On the set:** `develop` as pushed, built against the core link.
  Tom is signed in.

## Seen on the set

- Sign-in, Home with Continue Watching, and a title playing natively without
  error (Tom, through the inspector).
- The logo (Tom confirmed) and posters, including Continue Watching's expired
  signed URLs, which now load through core (inspector: no broken images).
- Load event at 18.6 s with the inspector attached, against about 68 s before;
  7.1 s clean since the eager compile (2026-12-02).
- Registering the transport keys succeeds since `tv.inputdevice` was added.

## Not yet seen

- [ ] Sign-in on the remote: Return closes the keyboard, Up and Down leave a
      field.
- [ ] Movies, TV Shows, detail, series, season, Music, Search, Status,
      Settings: looks against the Android TV client, focus, Back.
- [x] Search's category toggles are Movies, TV Shows and Music only (read on
      the set, 2026-12-02).
- [ ] Playback: seek, resume, the options panel, subtitles, episode next and
      previous, auto-advance, and return from standby. `TizenVideoPlayer` has
      unit tests on its pure parts only.
- [ ] A transport key press during playback.
- [ ] Failover between nodes on this set. The stall watchdog is its only
      detector here, and the combination has never been seen to work.
- [x] Movies cards with the letter placeholder: 3 of 613 movies, and the
      catalogue has no artwork for any of them, own or effective (2026-12-02).
      Correct as drawn; the gap is in the metadata.

## Open, not started

- [x] **Launch time** (2026-12-02, `3a6cac9`). A clean launch reached its
      load event at 19.2 s; 18.2 s of it was V8 parsing the 718 KB bundle
      three times, once per wrapper it is nested in (profiled: three equal
      thirds). `src/build/eagerCompile.ts`, run on the legacy chunk by
      `vite.config.ts`, parenthesises the three so each compiles once: load
      event at 7.1 s, Home drawn. `index.html` now draws the App's splash
      (logo 320 px, centred, measured) before the bundle runs; React replaces
      it on mount. Tom's eyes: a launch shows the logo at once, then Home
      with no flash between.
- [ ] **Panel size.** `webapis.productinfo` (needs Samsung's `webapis.js`)
      could say whether the panel is UHD, for capping automatic play as the
      Android client does. Costs a script at startup; Tom has not asked.
- [ ] **For core, not here:** the MPEG-TS preference is not gated on what the
      node performing the session can emit (`copy_into_mpegts` is read from one
      node, and another may serve). Raise with the Core session if it bites.
- [x] **The Android TV client's artwork gap** (2026-12-02): its `LazyArtwork`
      has no token fallback after the header-free URLs are refused. Told that
      session with the evidence; its fix is its own.

## The inspector on the set

QE55Q6FAM at TV_ADDRESS:26101, Tizen 3.0, app id `macha00001.Macha`.

`sdb -s TV_ADDRESS:26101 shell 0 was_kill macha00001.Macha`, then
`sdb -s TV_ADDRESS:26101 shell 0 debug macha00001.Macha 300`. The trailing
number is needed, or the answer is `closed`. It prints a port; `sdb forward
tcp:PORT tcp:PORT`, then `http://127.0.0.1:PORT/json` lists the page and its
WebSocket, and `Runtime.evaluate` works over it. `Page.captureScreenshot` times
out, so Tom's eyes are the check on looks; layout can be read with
`getBoundingClientRect`. The page answers about 20 s after a launch.

To tell CSS letterboxing from bars in the picture, paint the `<video>`
background magenta: anything still black is in the frame.

## Rules

Tom owns git: commit, push, merge or deploy only when he asks for that action.
Never enter his password. No emoji, no em dashes, no real media titles or
provider ids in anything committed, no Claude attribution in commits.
