# Active

## The job

Tom, 2026-11-04: the Tizen client is to be, as far as can be done, identical to
the React Native Android TV client, reoriginated rather than recovered from old
builds. `../macha-client-rn-tv` is the reference: read it, never edit it, and
never ask its session to touch the Samsung. Finished work is in
[`COMPLETED.md`](COMPLETED.md); [`docs/architecture.md`](../docs/architecture.md)
says what is shared and what differs.

## Resume here

- **In progress:** list loading with no freeze (Tom, 2026-12-23), the way the
  phone client does it (session "Macha Phone Client", `../macha-client-rn`).
  Written against local core, on the local branch `paged-library`; never
  yet run on the set. How it
  works is in [`docs/architecture.md`](../docs/architecture.md), "Library
  lists". Typecheck clean, 393 tests.
  - `node_modules/@machafoundation/core` is a symlink to `../macha-ts` (from
    `npm install --no-save`); package.json and the lockfile are untouched.
    Run `npm ci` before anything goes onto `develop`.

  Next, in order:
  1. Measure on the set (off the network since 17:45Z; waits on Tom to
     switch it on; "not today", 2026-12-24). On the live library: fetch, parse, sort and first draw,
     each apart. Then a `VITE_MACHA_FAKE_CATALOGUE=50000` build: first draw,
     frame times while scrolling, a letter jump. Check that
     `requestIdleCallback` exists on Chromium 47 before choosing core's
     `yieldToHost`. Send the figures to the phone client, and to core the
     load wall time and longest task: its whole lists now come in pages of
     200 (`008a8ec`), a guess until measured.
  2. On the same fake build, check by hand what no test covers: Back to a
     card far down, under each sort; a sort change keeps focus on its
     control; a letter far away lands on its card, and
     one pressed then left does not pull focus back; holding Down does not
     outrun the pages.
  3. Ship once core is on npm with the list routes and a node serves them
     (server 0.98.0, not released; live nodes run 0.97.3): `npm ci`, bump core, commit on Tom's word.

  Known gaps:
  - The whole list is mapped and sorted in slices (core `3394a34`), but its
    A to Z index is still built in one go during render, and Search still
    sorts its results in one go. Time both before changing either.
  - Back to a show the viewer did not reach through the library (an episode
    opened from Home, say) starts at the top of the paged list: its position
    is not known. The whole list still finds it by id.

  The phone's live figures to compare with (A85, whole lists): p99 frame
  500 ms (672 films) and 700 ms (147 shows) on 0.14.1, 89-105 ms on its
  develop; most of the old freeze was rendering, not core's parse.
- **Waits on macha-19:** exact starts, server option B (Tom chose it,
  2026-12-02): a remux generation whose timeline starts at the requested time,
  behind a switch. When it says the switch is live, test on the set: first
  frame at 102.0 s with offset 0, against 96.555 s now.
- **Waits on Tom's eyes:** see "Not yet seen".

## Decisions

- Books, import and manage are not on the TV; letterboxing is correct as drawn
  (Tom, 2026-11-05).
- Core comes from npm only; a change this client needs waits for core's
  release (Tom, 2026-12-02, after the link to a local checkout was pushed).
- Seeks aim at the keyframe at or before the target: early beats losing
  dialogue, and the native player cannot start between keyframes (Tom chose
  both this and server option B, 2026-12-02).
- Lists load as the phone's do, through core's `WindowedList`, prepared
  against local core and shipped only on a released core (Tom, 2026-12-23:
  "prepare and measure now"). The TV has no downloads, so only
  `isCatalogueListsUnsupported` falls back to the whole list.
- Segment times are the server's clock; this client never adds an offset
  (server 0.98.0 moves them onto the playback clock).

## Where things stand

- **Git:** `main` and the tag `v0.1.0` on `f8e4c3d`; `develop` carries the
  keyframe fix (committed and pushed 2026-12-23, Tom's word). The list work
  is on the local branch `paged-library` (Tom, 2026-12-24), not pushed: it
  does not build on npm's core 0.24.0. Move it onto `develop` once core is
  released.
- **On the set:** `develop` with the keyframe fix, on core 0.24.0 from npm. Tom is signed in.

## Not yet seen

- [ ] A launch shows the logo at once, then Home with no flash between.
- [ ] Sign-in on the remote: Return closes the keyboard, Up and Down leave a
      field.
- [ ] Movies, TV Shows, detail, series, season, Music, Search, Status,
      Settings: looks against the Android TV client, focus, Back.
- [ ] Playback: seek, resume, the options panel, subtitles, episode next and
      previous, auto-advance, and return from standby.
- [ ] A transport key press during playback.
- [ ] Failover between nodes on this set. The stall watchdog is its only
      detector here, and the combination has never been seen to work.

## Open, not started

- [ ] **Panel size.** `webapis.productinfo` could say whether the panel is
      UHD, for capping automatic play as the Android client does. Tom has not
      asked.
- [ ] **For core, not here:** the MPEG-TS preference is not gated on what the
      node performing the session can emit. Raise with the Core session if it
      bites.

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
