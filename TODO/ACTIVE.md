# Active

## The job

Tom, 2026-11-04: the Tizen client is to be, as far as can be done, identical to
the React Native Android TV client, reoriginated rather than recovered from old
builds. `../macha-client-rn-tv` is the reference: read it, never edit it, and
never ask its session to touch the Samsung. Finished work is in
[`COMPLETED.md`](COMPLETED.md); [`docs/architecture.md`](../docs/architecture.md)
says what is shared and what differs.

## Resume here

- **In progress:** list loading with no freeze while loading (Tom,
  2026-12-23): adopt the phone client's approach (session "Macha Phone
  Client", `../macha-client-rn`, files `src/hooks/useWindowedList.ts`,
  `src/app/movies/index.tsx`). Tom chose "prepare and measure now": build
  against local core, uncommitted, ship on npm core once core releases and
  Macha serves the routes (planned after server 0.97.3). Against live nodes
  the phone still loads whole and still freezes.
  State of the work (2026-12-23, 18:00Z):
  1. `node_modules/@machafoundation/core` is a symlink to `../macha-ts` via
     `npm install --no-save`; package.json and the lockfile untouched
     (copies in the scratchpad). Undo with `npm ci` before any commit.
  2. Done, typecheck clean, 392 tests: the articles change from core after
     0.24.0 (`MachaProvider` reads `readArticles()`, exposes `articles`,
     App passes it to Library, Music and Search); `useWindowedList.ts`;
     `library/pagedLibrary.ts` + 6 tests (seen red); `LibraryScreen.tsx`
     is `LibraryScreen` choosing `PagedLibrary` (core's `WindowedList`
     over `mediaListApi.page`, placeholders, every letter offered, a jump
     asks `letterQuery`) or `WholeLibrary` (falls back on
     `isCatalogueListsUnsupported`), one shared `LibraryGrid`; Back
     returns by a `LibraryPlace` per kind in a ref in App's Shell.
  3. Done: measuring build `VITE_MACHA_FAKE_CATALOGUE=<n>` (and
     `VITE_MACHA_FAKE_DELAY_MS`) swaps `mediaListApi` for core's
     `FakeCatalogueLists` in `MachaProvider`, through Vite `define`; a
     normal build folds it out (744,042 bytes against 747,493 with it).
  4. Next: measure on the set (off since 17:45Z; Tom: "not today"): today's whole-list split (fetch, parse, sort, first
     draw) on the live library, then the paged grid on a 50,000-title
     fake: first draw, frame times while scrolling, a letter jump, Back.
     Check `requestIdleCallback` on Chromium 47 before choosing
     `yieldToHost`. Send the figures to the phone client.
  5. Core added `catalogueSortFor(key)` on develop (`fca869b`, dist not
     rebuilt): same mappings, undefined for `relevance`. When Core says dist
     is built, drop ours and write `catalogueSortFor(sort) ?? 'title'`.
     Known differences, Core's to close: `recent` pages by the server's
     first-added time but the whole list orders by `updated_ns` (they part
     after a re-catalogue); the server sorts on `sort_title`, the whole list
     on the shown title. Year ties agree.
  6. Ship once core is on npm with the list routes and a node serves them:
     `npm ci`, bump core, commit on Tom's word.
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
  is uncommitted and stays so until core is on npm.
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
