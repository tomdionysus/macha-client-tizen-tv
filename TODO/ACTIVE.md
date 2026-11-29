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

## Where things stand

- **Git:** `develop` is `af7963f` (Search offers no Books category), pushed.
  `main` and the tag `v0.1.0` are on `7691b6f`, one commit behind, because Tom
  asked for a push without a merge.
- **On the set:** `af7963f` is installed. Tom is signed in.
- **Core is linked** (`file:../macha-ts`), on `main` too, where the other
  clients install from npm. Tom has not said which he wants.

## Seen on the set

- Sign-in, Home with Continue Watching, and a title playing natively without
  error (Tom, through the inspector).
- The logo (Tom confirmed) and posters, including Continue Watching's expired
  signed URLs, which now load through core (inspector: no broken images).
- Load event at 18.6 s with the inspector attached, against about 68 s before.
- Registering the transport keys succeeds since `tv.inputdevice` was added.

## Not yet seen

- [ ] Sign-in on the remote: Return closes the keyboard, Up and Down leave a
      field.
- [ ] Movies, TV Shows, detail, series, season, Music, Search, Status,
      Settings: looks against the Android TV client, focus, Back.
- [ ] Search's category toggles are Movies, TV Shows and Music only.
- [ ] Playback: seek, resume, the options panel, subtitles, episode next and
      previous, auto-advance, and return from standby. `TizenVideoPlayer` has
      unit tests on its pure parts only.
- [ ] A transport key press during playback.
- [ ] Failover between nodes on this set. The stall watchdog is its only
      detector here, and the combination has never been seen to work.
- [ ] One Movies card draws its letter placeholder: does that title have
      artwork?

## Open, not started

- [ ] **Launch time.** The screen is black until the bundle has run. Time a
      clean launch (no inspector) and trace it. A static splash in
      `index.html` would show the logo at once. The 43 s handler measured on
      the old build was never identified.
- [ ] **Panel size.** `webapis.productinfo` (needs Samsung's `webapis.js`)
      could say whether the panel is UHD, for capping automatic play as the
      Android client does. Costs a script at startup; Tom has not asked.
- [ ] **For core, not here:** the MPEG-TS preference is not gated on what the
      node performing the session can emit (`copy_into_mpegts` is read from one
      node, and another may serve). Raise with the Core session if it bites.
- [ ] **Possibly in the Android TV client too:** its `viewerText.ts` had no
      label for core's `books` search category, and its artwork has the same
      expired-URL gap this client fixed. Neither checked there.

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
