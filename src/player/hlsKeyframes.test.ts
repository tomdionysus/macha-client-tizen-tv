import { describe, expect, it } from 'vitest';
import { keyframeSeekTarget, keyframeTimesMs, mediaPlaylistUrl } from './hlsKeyframes';

const MEDIA = [
  '#EXTM3U',
  '#EXT-X-VERSION:3',
  '#EXT-X-TARGETDURATION:15',
  '#EXT-X-PLAYLIST-TYPE:VOD',
  '#EXT-X-INDEPENDENT-SEGMENTS',
  '#EXTINF:4.129,',
  'segment0.ts',
  '#EXTINF:4.713,',
  'segment1.ts',
  '#EXTINF:9.593,',
  'segment2.ts',
  '#EXT-X-ENDLIST',
  '',
].join('\n');

describe('mediaPlaylistUrl', () => {
  it('resolves the first stream a master playlist names against the master', () => {
    const master = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=2407972\nmedia.m3u8\n';
    expect(mediaPlaylistUrl(master, 'http://node/s/abc/3/master.m3u8')).toBe('http://node/s/abc/3/media.m3u8');
  });

  it('is the playlist itself when that is already a media playlist', () => {
    expect(mediaPlaylistUrl(MEDIA, 'http://node/media.m3u8')).toBe('http://node/media.m3u8');
  });

  it('is nothing for a master that names no stream', () => {
    expect(mediaPlaylistUrl('#EXTM3U\n', 'http://node/master.m3u8')).toBeUndefined();
  });
});

describe('keyframeTimesMs', () => {
  it('lists the segment starts of a playlist whose segments are independent', () => {
    expect(keyframeTimesMs(MEDIA)).toEqual([0, 4129, 8842]);
  });

  it('knows no keyframes when the playlist does not promise independent segments', () => {
    expect(keyframeTimesMs(MEDIA.replace('#EXT-X-INDEPENDENT-SEGMENTS\n', ''))).toEqual([]);
  });

  it('knows none from a duration it cannot read', () => {
    expect(keyframeTimesMs(MEDIA.replace('#EXTINF:4.713,', '#EXTINF:x,'))).toEqual([]);
  });
});

describe('keyframeSeekTarget', () => {
  const keyframes = [0, 4129, 8842, 18435];

  it('aims a new stream at the keyframe at or before the target, so the set lands early rather than late', () => {
    expect(keyframeSeekTarget(keyframes, 5445)).toBe(4129);
    expect(keyframeSeekTarget(keyframes, 2954)).toBe(0);
    expect(keyframeSeekTarget(keyframes, 8842)).toBe(8842);
  });

  it('aims a forward seek within the stream at the keyframe before its target when that moves it forward', () => {
    expect(keyframeSeekTarget(keyframes, 12000, 2000)).toBe(8842);
  });

  it('keeps a backward seek at or before its target', () => {
    expect(keyframeSeekTarget(keyframes, 9000, 15000)).toBe(8842);
  });

  it('never turns a forward seek backward: it goes on to the next keyframe', () => {
    expect(keyframeSeekTarget(keyframes, 12000, 10000)).toBe(18435);
    expect(keyframeSeekTarget(keyframes, 20000, 19000)).toBe(20000);
  });

  it('goes where it is asked when no keyframe is known', () => {
    expect(keyframeSeekTarget([], 5445, 0)).toBe(5445);
  });
});
