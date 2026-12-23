# Completed

## v0.1.0 (2026-11-05)

Every screen and component ported from the Android TV client onto DOM
primitives; `TizenVideoPlayer` on native HLS in MPEG-TS.

## On `develop`, committed and pushed 2026-12-02

Typecheck clean, 375 tests, Samsung build green and installed on the set. The
whole history was rewritten onto core from npm the same day (Tom's word);
backups are the local branches `backup/develop-before-npm`,
`backup/main-before-npm` and the tag `backup/v0.1.0-before-npm`.

- **Core from npm**, `^0.24.0`, never a local checkout.
- **Skip intro, recap, credits and preview** (`useMediaSegments.ts`,
  `PlayerScreen.tsx`, core's `activeSegment` and `segmentSkip`). Seen on the
  set: the button alone bottom right, OK seeks with the chrome hidden, end
  credits offer "Next episode". On a mixed cluster core walks past the 404 of
  nodes before server 0.97.0 (seen, no pin).
- **Per-account stores**, **a refused session ends the admission**,
  **`needsPipelineKeptWarm`** (pause over 80 s then resume: no freeze, Tom on
  the set).
- **Launch in 7.1 s instead of 19.2 s** (`src/build/eagerCompile.ts`, 3 tests,
  seen red): the legacy bundle was parsed three times. `index.html` draws the
  splash before the bundle runs.
- Search's toggles are Movies, TV Shows and Music only (read on the set).
- Movies with the letter placeholder: 3 of 613, and the catalogue has no
  artwork for them. Correct as drawn.
- The Android TV client's artwork token gap: told that session.

## Committed 2026-12-23 (made 2026-12-02)

- **Seeks land on keyframes**: 386 tests on npm core 0.24.0, typecheck clean,
  on the set. A skip
  to 102.0 s played from 106.9 s before; now from 96.555 s, 0.64 s after the
  old stream empties, offered once per segment per file. Tom: "slightly early,
  but that's better than before".
