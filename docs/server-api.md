# Using the Macha API

The route reference is the server's, in the
[`macha`](https://github.com/tomdionysus/macha) repo's `docs/`. This page
records what this client relies on. The wire types and HTTP adapters are in
`@machafoundation/core`; screens use core's `MediaApi` and never parse Macha
JSON, with one exception: the subtitle segment manifest
(`src/platform/WebSubtitles.ts`).

## Errors

Errors are `{ "error": { "code", "message", "reason"? } }`. The client acts on
the code and words it in `src/text/viewerText.ts`; the message is for people.

## Sessions and roles

Every request carries the bearer token core mints (`POST /api/v1/session`); a
session is valid on every node. `401` means mint again; `403` is final. A
session granted no roles meets the sign-in screen. Sign-out stops playback
first, because a playback session cannot be closed once its token is revoked.

Signed URLs carry no token: artwork, and the stream and subtitle URLs a
playback session returns. Signed artwork URLs expire; see
[architecture](architecture.md).

## Endpoints

Configured URLs are seeds, not the membership list. Core discovers the rest
from `GET /api/v1/status` and probes `GET /api/v1/health`. The build's address
is in `.env.samsung`; Settings can replace it, and a change restarts the app.

## Playback

The client decides; the server performs. Core reads
`GET /api/v1/playback/media?item_id=`, chooses a file and a mode against this
set's capabilities and `TizenPlatform.playbackPolicy`, and starts a session
naming `media_id`. A session belongs to the node that created it and counts
against that node's limits, so leaving the player deletes it, and so does the
set hiding the app.

Positions are integer milliseconds. Timeouts come from the node
(`PlaybackSource.budgets`); a missing one lengthens a wait, never shortens it.
Controls come from the session's `options`, never from local guesses.
Subtitles are a segmented WebVTT manifest; only segments near the playhead are
fetched.

## Continue Watching

Not a server API. Core keeps it locally, per installation.
