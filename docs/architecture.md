# Architecture

The [principles and laws](principles-and-laws.md) constrain everything here.

This client is the Android TV client,
[`macha-client-rn-tv`](https://github.com/tomdionysus/macha-client-rn-android-tv),
on Samsung's 2017 Tizen browser. Where the two differ, the reason is the
platform. A change to a screen, the focus model or the theme belongs in both.

## Layers

```text
                          Macha cluster
                             |
       /api/v1/catalogue       /api/v1/playback
                |                    |
  ==============|====================|=============== @machafoundation/core
          MachaMediaApi         PlaybackRuntime
                |                /          \
                |   PlaybackCoordinator   Player (interface)
  ==============|====================|=======|======= this client
       screens and components    TizenPlatform, TizenVideoPlayer
       (the Android TV client's)       |
                |                 <video>, native HLS, MPEG-TS
     components/primitives.tsx
     (View, Text, ScrollView, Image on the DOM)
```

Core holds the endpoint registry, health monitoring, failover, the session and
the playback chooser. If every client would have to do something, it belongs in
core.

## What is shared with the Android TV client

- **Copied unchanged:** the platform-neutral logic and its tests: `src/app/`
  (navigation stack rules, access gate, library trail, resume and progress),
  `src/text/viewerText.ts`, `src/hooks/tvFocus.ts`, `src/hooks/focusScroll.ts`,
  `src/screens/library/gridWindow.ts` (plus `rowSpacers`, this client's own),
  `src/screens/player/*.ts`.
- **Ported line for line:** every screen and component. React Native's boxes
  become `View`, `Text`, `ScrollView` and `Image` from
  `src/components/primitives.tsx`, and styles stay inline objects from
  `src/styles/theme.ts`, so a screen here reads as its counterpart does.
- **The navigation model:** one stack of routes in `src/App.tsx`, no router and
  no URLs. Back unwinds it level by level; only Home exits.

## What differs, and why

- **Library lists.** Movies and TV Shows come in sorted pages from the server
  through core's `WindowedList`, read by position under the rows on screen,
  as the phone client's Films grid does; nothing is fetched, parsed or sorted
  whole, so a large library does not freeze the set. Placeholders hold a
  card's place until its page lands, and a letter on the A to Z strip asks
  the server where that letter starts (`src/screens/library/pagedLibrary.ts`).
  A node without the list routes gets today's whole list, mapped and
  sorted by core a few milliseconds at a time (`orderMediaInSlices`).
  Only the rows near the viewport are drawn, between two spacers
  (`rowSpacers`), so a draw costs the same at any length. Back returns to a
  card by its position and sort, kept per library in `App.tsx`. A
  build with `VITE_MACHA_FAKE_CATALOGUE=<n>` reads core's fake catalogue of
  that many films instead, to measure the grid; other builds leave it out.
  (Prepared on unreleased core; see TODO/ACTIVE.md.)
- **Playback.** `TizenVideoPlayer` drives one `<video>` through the set's
  native HLS player. No standby, no handover and no hls.js: Chromium 47's
  MediaSource takes only fMP4, and fMP4 is what this set breaks on (HEVC is a
  black screen, AAC is silent, E-AC-3 drops out). `TizenPlatform.playbackPolicy`
  asks for MPEG-TS and never a whole file. Native HLS fails for good on a
  segment that is not ready, so the player declares `needsProducedSource` and
  core holds the source until the node has produced it. The start and stall
  watchdogs are core's; the stall watchdog is the whole of failover detection,
  because the native player can fail without raising an error. The native
  player starts only at a keyframe and, sent between two, plays from the later
  one, so `src/player/hlsKeyframes.ts` reads the generation's segment starts
  (keyframes, under `INDEPENDENT-SEGMENTS`) and every seek aims at the one at
  or before its target: a seek lands up to one segment early, never late.
- **Focus.** The registry and its scoring are the Android TV client's. Each
  element reads its own rectangle (`getBoundingClientRect`) at the press, so
  nothing is measured ahead and a scrolled page needs no correction.
- **Remote.** `src/hooks/useTvNavigation.ts` turns key events into the same
  commands: arrows, OK and Return (`SamsungDpadInput`), and the transport keys
  (`SamsungMediaKeys`), which must be registered with the set and need the
  `tv.inputdevice` privilege. Return goes through `src/hooks/backHandler.ts`,
  which asks the latest listener first, as React Native's `BackHandler` does.
- **Text fields.** A field owns OK and the caret keys while it has DOM focus,
  and the set's keyboard is up. Return closes it; Up and Down leave it.
- **Storage** is `localStorage`, synchronous, so there is nothing to hydrate.
- **Offline screen.** Lists the server addresses and says the set could not
  connect. The Android TV client asks each address natively and says which
  answered or had its certificate refused; a browser is told none of that.
- **Volume** is the television's. The element stays at unity.
- **Artwork** is plain `<img>`. A Continue Watching entry keeps the signed URL
  it was saved with, which expires; when every URL an image can use has been
  refused, `LazyArtwork` fetches the image through core with the session's
  token.

## The engine

Chromium 47 (Tizen 3), measured on the set:

- **Missing:** `Proxy`, which cannot be polyfilled, so nothing may use it.
  `AbortController`, which `src/platform/AbortControllerPolyfill.ts` installs
  before anything else runs. `crypto.randomUUID`. `keepalive` and
  `RequestInit.cache`, which is not ignored but absent, so `no-store` does
  nothing; core busts its own probe URLs for that reason.
- **CSS:** no grid, flex `gap`, custom properties, `aspect-ratio`, `inset`,
  `clamp()`, `min()` or eight-digit hex colours. Spacing is margins, sizes are
  computed in `theme.ts`, and colours go through `cssColour`.
- **Events:** `{ once: true }` is ignored by the native `addEventListener`, so
  listeners are removed by hand.
- **Present and behaving:** `fetch`, `Response`, `Headers`, `URL`, `Blob`,
  `DOMException`, `crypto.getRandomValues`.
- **Surface:** 1920x1080 at ratio 1, on a 3840x2160 panel that the app cannot
  query, so automatic play is not capped by screen size. With the keyboard up
  the page is 604 high.

## Rules

- The client knows nothing of extents, replicas, peers or routing.
- The client never transcodes and never builds a stream URL.
- Platform-specific code is limited to `src/platform/`, `src/player/`, the
  remote and the primitives.
- React owns browsing, focus and player chrome; core owns playback resources.
- Every word a viewer sees is in `src/text/viewerText.ts`.
