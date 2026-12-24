import { useEffect, useState, type DependencyList } from 'react';
import { WindowedList, type RootedPage } from '@machafoundation/core';

export interface WindowedListState<T> {
  /** Undefined only before the first effect. */
  list?: WindowedList<T>;
  /** Moves on when a page arrives, at most once a frame. */
  version: number;
}

/**
 * Core's `WindowedList` for one view, as the phone client holds it. Leaving
 * the view, or a change in `deps`, closes it, which cancels every read it has
 * out. Pages arriving together draw once.
 */
export function useWindowedList<T>(
  fetchPage: (offset: number, limit: number, signal: AbortSignal) => Promise<RootedPage<T>>,
  deps: DependencyList,
): WindowedListState<T> {
  const [state, setState] = useState<WindowedListState<T>>({ version: 0 });

  useEffect(() => {
    let frame: number | undefined;
    const list = new WindowedList<T>(fetchPage, {
      onChange: () => {
        if (frame !== undefined) return;
        frame = requestAnimationFrame(() => {
          frame = undefined;
          setState((current) => (current.list === list ? { list, version: current.version + 1 } : current));
        });
      },
    });
    setState({ list, version: 0 });
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      list.close();
    };
    // `deps` stands for what `fetchPage` reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}
