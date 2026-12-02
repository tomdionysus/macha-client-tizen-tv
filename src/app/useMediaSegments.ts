import type { MediaSegment } from '@machafoundation/core';
import { useAsync } from '../hooks/useAsync';
import { playbackLog } from '../diagnostics/playbackLog';
import { useMacha } from './MachaProvider';

const NONE: readonly MediaSegment[] = [];

/**
 * The skippable stretches of the file playing (server 0.97.0), fetched once
 * per file: core's call is uncached, and a failover or a version change moves
 * `mediaId`. None is the answer to every failure. A node before 0.97.0 has no
 * route (404) and a book has no timeline (422), and a skip button is never
 * worth an error on screen.
 */
export function useMediaSegments(mediaId: string | undefined): readonly MediaSegment[] {
  const { services } = useMacha();
  const { value } = useAsync(async (signal) => {
    if (!mediaId) return NONE;
    try {
      return await services.catalogueApi.segments(mediaId, signal);
    } catch (error) {
      if (!signal.aborted) playbackLog.info('segments-unavailable', { message: String(error) });
      return NONE;
    }
  }, [services.catalogueApi, mediaId]);
  return value ?? NONE;
}
