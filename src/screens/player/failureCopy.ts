import {
  isAccountSessionLimit,
  isAccountTranscodeLimit,
  playbackFailureCode,
  playbackFailureDetail,
} from '@machafoundation/core';
import { errorText } from '../../text/viewerText';

/**
 * The account-cap sentences, the failures a viewer can act on. Every other
 * failure is worded by `errorText`, never from its message, which is log text.
 *
 * Core decides which failure this is (`isAccountSessionLimit`,
 * `isAccountTranscodeLimit`, `playbackFailureCode`); the code strings are
 * spelled nowhere in this tree.
 */
export const ACCOUNT_SESSION_LIMIT_COPY =
  'Another screen on this account is playing. Stop it there, or wait for it to finish.';

/**
 * Core has already tried every node, so each one it reached was at the
 * account's limit. A stream that needs no conversion may still play.
 */
export const ACCOUNT_TRANSCODE_LIMIT_COPY =
  'This account is already converting as many streams as the servers allow. Stop one on another screen, or play this without converting.';

export interface FailureCopy {
  headline: string;
  /** The server's own sentence, via core's `playbackFailureDetail`. Small print, never the headline. */
  detail?: string;
  /** The server's machine code, for the trail and small print; never the headline. */
  code?: string;
}

export function failureCopy(
  error: Error,
  isCap: (error: unknown) => boolean = isAccountSessionLimit,
  isTranscodeCap: (error: unknown) => boolean = isAccountTranscodeLimit,
): FailureCopy {
  const headline = isCap(error)
    ? ACCOUNT_SESSION_LIMIT_COPY
    : isTranscodeCap(error)
      ? ACCOUNT_TRANSCODE_LIMIT_COPY
      : errorText(error);
  return {
    headline,
    detail: playbackFailureDetail(error),
    code: playbackFailureCode(error),
  };
}
