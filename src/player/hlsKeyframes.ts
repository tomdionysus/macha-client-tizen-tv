/**
 * Where this set's player can start: a keyframe, and only a keyframe.
 *
 * Asked to seek between two, Tizen 3's native HLS plays from the later one
 * (measured 2026-12-02: 2.954 s into a stream played from 4.184 s, the
 * segment that began at 4.129 s; a skip to an intro's end dropped 4.9 s of
 * dialogue). Asked to seek to a keyframe, it lands exactly. So a seek is aimed
 * at the keyframe at or before the target, and lands early rather than late.
 *
 * The keyframes known are the segment starts of the stream's media playlist,
 * which are keyframes only where the playlist says its segments are
 * independent (`#EXT-X-INDEPENDENT-SEGMENTS`); without that, none are known
 * and seeks go where they are asked.
 */

/** The media playlist a master names first, or the playlist itself when it is one. */
export function mediaPlaylistUrl(playlist: string, playlistUrl: string): string | undefined {
  if (playlist.includes('#EXTINF:')) return playlistUrl;
  const uri = playlist
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line !== '' && !line.startsWith('#'));
  return uri === undefined ? undefined : new URL(uri, playlistUrl).href;
}

/** Segment starts in ms from the playlist's start, when its segments begin on keyframes. */
export function keyframeTimesMs(mediaPlaylist: string): number[] {
  const lines = mediaPlaylist.split('\n').map((line) => line.trim());
  if (!lines.includes('#EXT-X-INDEPENDENT-SEGMENTS')) return [];
  const starts: number[] = [];
  let elapsedSeconds = 0;
  for (const line of lines) {
    if (!line.startsWith('#EXTINF:')) continue;
    const duration = Number.parseFloat(line.slice('#EXTINF:'.length));
    if (!Number.isFinite(duration) || duration < 0) return [];
    starts.push(Math.round(elapsedSeconds * 1000));
    elapsedSeconds += duration;
  }
  return starts;
}

/**
 * Where to aim a seek to `targetMs`: the last keyframe at or before the
 * target. A seek within a playing stream from `fromMs` that would then not
 * move forward goes to the first keyframe after the target instead, where
 * the player would go anyway. The target itself when no keyframe is known or
 * none fits.
 */
export function keyframeSeekTarget(keyframesMs: readonly number[], targetMs: number, fromMs?: number): number {
  let before: number | undefined;
  let after: number | undefined;
  for (const keyframe of keyframesMs) {
    if (keyframe <= targetMs) before = keyframe;
    else {
      after = keyframe;
      break;
    }
  }
  if (before === undefined) return targetMs;
  if (fromMs !== undefined && targetMs > fromMs && before <= fromMs) return after ?? targetMs;
  return before;
}
