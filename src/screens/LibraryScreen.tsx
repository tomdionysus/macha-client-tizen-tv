import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { css, ScrollView, View, type Style } from '../components/primitives';
import {
  ALPHABET_INDEX,
  catalogueSortFor,
  DEFAULT_LIBRARY_SORT,
  isCatalogueListsUnsupported,
  LIBRARY_SORTS,
  orderMediaInSlices,
  type MachaMediaListApi,
  type MachaServices,
  type MediaApi,
  type MediaSortKey,
  type MediaSummary,
  type AlphabetIndexKey,
  type TitleArticles,
} from '@machafoundation/core';
import { useRefreshableAsync } from '../hooks/useAsync';
import { useWindowedList } from '../hooks/useWindowedList';
import { ErrorMessage, Loading, PageTitle, RefreshError } from '../components/Status';
import { MediaCard } from '../components/MediaCard';
import { AlphabetIndex, alphabetStripWidth } from '../components/AlphabetIndex';
import { SortControl } from '../components/SortControl';
import { availableToPlay } from '@machafoundation/core';
import { mediaFocusId, useAlphabetIndex } from '../hooks/useAlphabetIndex';
import { jumpTarget, scrollTarget } from '../hooks/focusScroll';
import { tvFocus } from '../hooks/tvFocus';
import { CARD_FRAME, layout, pageGutter, rem } from '../styles/theme';
import {
  cardBox,
  columnsFor,
  mountedRows,
  rowCount,
  rowPitch,
  rowSpacers,
  type GridMetrics,
} from './library/gridWindow';
import { catalogueKindFor, letterQuery, type LibraryKind, type LibraryPlace } from './library/pagedLibrary';

interface LibraryProps {
  kind: LibraryKind;
  sort: MediaSortKey;
  onSort: (sort: MediaSortKey) => void;
  onOpen: (media: MediaSummary) => void;
  /** Focus landed on a card: where Back should return to. */
  onPlace: (place: LibraryPlace) => void;
}

/**
 * Movies or TV Shows. The list comes in sorted pages from the server through
 * core's `WindowedList`, read by position under the rows on screen, as the
 * phone client does: nothing is fetched, parsed or sorted whole, so nothing
 * freezes however large the library. A node without the list routes gets the
 * whole list, ordered here by core (`LIBRARY_SORTS`, `orderMediaInSlices`).
 */
export function LibraryScreen({
  api,
  lists,
  slices,
  articles,
  kind,
  onOpen,
  place,
  onPlace,
}: {
  api: MediaApi;
  lists: MachaMediaListApi;
  /** Core's budget for long work on this thread. */
  slices: MachaServices['slices'];
  /** The server's leading title words, from `useMacha`. */
  articles: TitleArticles;
  kind: LibraryKind;
  onOpen: (media: MediaSummary) => void;
  /** Where Back is returning to; read at mount only. */
  place?: LibraryPlace;
  onPlace: (place: LibraryPlace) => void;
}): React.JSX.Element {
  const [sort, setSort] = useState<MediaSortKey>(place?.sort ?? DEFAULT_LIBRARY_SORT);
  const [whole, setWhole] = useState(false);
  // Stable, or every redraw of the shell would send the paged list back to its top.
  const onUnavailable = useCallback(() => setWhole(true), []);
  const shared: LibraryProps = { kind, sort, onSort: setSort, onOpen, onPlace };
  return whole ? (
    <WholeLibrary api={api} slices={slices} articles={articles} {...shared} />
  ) : (
    <PagedLibrary lists={lists} onUnavailable={onUnavailable} returnTo={place?.index} {...shared} />
  );
}

/** Every letter may have titles: the strip cannot know which before reading. */
const EVERY_KEY = new Set<AlphabetIndexKey>(ALPHABET_INDEX);

function PagedLibrary({
  lists,
  onUnavailable,
  returnTo,
  ...props
}: LibraryProps & {
  lists: MachaMediaListApi;
  onUnavailable: () => void;
  /** The position Back is returning to; read at mount only. */
  returnTo?: number;
}) {
  const { kind, sort } = props;
  const { list } = useWindowedList<MediaSummary>(
    (offset, limit, signal) => lists.page({ kind: catalogueKindFor(kind), sort: catalogueSortFor(sort) ?? 'title', offset, limit }, signal),
    [lists, kind, sort],
  );
  const [failure, setFailure] = useState<Error>();
  /** The card focus is on or is returning to, by position; -1 for none. */
  const at = useRef(returnTo ?? -1);
  // A new sort starts a new list whose count is not known yet. The old count
  // holds the grid up meanwhile, or the sort control would go, and focus with it.
  const count = useRef<number | undefined>(undefined);
  if (list?.total !== undefined) count.current = list.total;

  const onWindow = useCallback(
    (start: number, count: number) => {
      list?.window(start, count).then(
        () => setFailure(undefined),
        (error: unknown) => {
          if (isCatalogueListsUnsupported(error)) onUnavailable();
          else setFailure(error instanceof Error ? error : new Error(String(error)));
        },
      );
    },
    [list, onUnavailable],
  );

  // The first page gives the count, and so the grid's full height; from then
  // on the grid says what it shows.
  useEffect(() => {
    if (count.current === undefined) onWindow(0, FIRST_WINDOW);
  }, [onWindow]);

  const jump = async (key: AlphabetIndexKey): Promise<number | undefined> => {
    const asked = tvFocus.selected();
    const page = await lists.page(letterQuery(kind, key));
    // The viewer moved on while it was asked, perhaps to another letter.
    if (tvFocus.selected() !== asked) return undefined;
    // The letter's first title that can take focus, as in the whole list.
    const found = Math.max(0, page.items.findIndex(availableToPlay));
    const target = page.items[found];
    if (!target) return undefined;
    at.current = page.offset + found;
    // Its page may not be here yet: the strip keeps focus until the card is.
    tvFocus.restoreWhenPresent(mediaFocusId(target.id));
    return at.current;
  };

  return (
    <LibraryGrid
      {...props}
      onPlace={(place) => {
        at.current = place.index;
        props.onPlace(place);
      }}
      onSort={(next) => {
        at.current = -1;
        props.onSort(next);
      }}
      total={count.current}
      item={(index) => list?.item(index)}
      restoreIndex={at.current}
      onWindow={onWindow}
      error={failure}
      loading={!failure}
      availableKeys={EVERY_KEY}
      jump={jump}
    />
  );
}

/** One array for ever, so what is worked out from it is not worked out again. */
const NO_ITEMS: readonly MediaSummary[] = [];

function WholeLibrary({
  api,
  slices,
  articles,
  ...props
}: LibraryProps & { api: MediaApi; slices: MachaServices['slices']; articles: TitleArticles }) {
  const { kind, sort } = props;
  const result = useRefreshableAsync(() => (kind === 'movies' ? api.movies() : api.shows()), [api, kind]);
  // Sorted a few milliseconds at a time, so the set keeps drawing. The old
  // order stays up until the new one is ready, and the sort control with it.
  const ordered = useRefreshableAsync(
    async (signal) => result.value && orderMediaInSlices(result.value, sort, LIBRARY_SORTS, articles, slices, signal),
    [result.value, sort, articles, slices],
  );
  const items = ordered.value ?? NO_ITEMS;
  const error = result.error ?? ordered.error;
  // A letter leads only to titles that can take focus.
  const alphabet = useAlphabetIndex(useMemo(() => items.filter(availableToPlay), [items]), articles);
  const restoreId = tvFocus.pendingRestore() ?? tvFocus.selected();
  const jump = async (key: AlphabetIndexKey): Promise<number | undefined> => {
    const mediaId = alphabet.jumpTo(key);
    return mediaId === undefined ? undefined : items.findIndex((entry) => entry.id === mediaId);
  };
  return (
    <LibraryGrid
      {...props}
      total={ordered.value?.length}
      item={(index) => items[index]}
      restoreIndex={items.findIndex((entry) => mediaFocusId(entry.id) === restoreId)}
      error={error}
      loading={!error}
      availableKeys={alphabet.availableKeys}
      jump={jump}
    />
  );
}

/**
 * The catalogue grid, from `.media-grid` in base.css: rows of as many cards as
 * the width holds. Only the rows near the viewport are drawn; one empty box
 * above and one below stand in for the rest, so the grid is full height from
 * the first answer and nothing moves (see `gridWindow`). A card whose item has not
 * arrived is an empty box of a card's size. The alphabet index shows only in
 * title order, where a letter names a run of the grid.
 */
function LibraryGrid({
  kind,
  sort,
  onSort,
  onOpen,
  onPlace,
  total,
  item,
  restoreIndex,
  onWindow,
  error,
  loading,
  availableKeys,
  jump,
}: LibraryProps & {
  /** Undefined until the first answer. */
  total: number | undefined;
  item: (index: number) => MediaSummary | undefined;
  /** The card Back returns to, or -1. */
  restoreIndex: number;
  /** The positions on screen changed: read them. */
  onWindow?: (start: number, count: number) => void;
  error: Error | undefined;
  loading: boolean;
  availableKeys: Set<AlphabetIndexKey>;
  /** Moves focus to the letter's first title and answers its position. */
  jump: (key: AlphabetIndexKey) => Promise<number | undefined>;
}): React.JSX.Element {
  const indexed = sort === 'title';
  const scroller = useRef<HTMLDivElement | null>(null);
  const grid = useRef<HTMLDivElement | null>(null);
  /** The scroller's box; it does not scroll. */
  const [viewport, setViewport] = useState<{ width: number; height: number }>();
  /** The grid's offset within the scrolled content. */
  const [gridY, setGridY] = useState(0);
  /** Where the page is scrolled to, which decides the rows mounted. */
  const [scrollTop, setScrollTop] = useState(0);
  /** A card's height as laid out, the tallest seen; the estimate stands in until one is. */
  const [measuredCardHeight, setMeasuredCardHeight] = useState<number>();
  const ready = total !== undefined;

  // The geometry settles once the list is up; a television does not resize.
  useLayoutEffect(() => {
    const view = scroller.current;
    if (view) setViewport({ width: view.clientWidth, height: view.clientHeight });
    if (grid.current) setGridY(grid.current.offsetTop);
  }, [ready]);

  const cardWidth = layout.mediaCardWidth;
  const metrics: GridMetrics = {
    columns: columnsFor((viewport?.width ?? 0) - gridPaddingLeft - gridPaddingRight, cardWidth, columnGap),
    cardWidth,
    cardHeight: measuredCardHeight ?? cardWidth * 1.5 + rem(3),
    columnGap,
    rowGap,
  };
  const rows = rowCount(total ?? 0, metrics.columns);
  const mounted = mountedRows({
    scrollTop,
    viewportHeight: viewport?.height ?? 0,
    gridTop: gridY,
    pitch: rowPitch(metrics),
    rows,
    overscan: OVERSCAN_ROWS,
  });

  useEffect(() => {
    if (!viewport || rows === 0 || !onWindow) return;
    onWindow(mounted.first * metrics.columns, (mounted.last - mounted.first + 1) * metrics.columns);
  }, [onWindow, viewport, rows, mounted.first, mounted.last, metrics.columns]);

  // Default focus goes to the first title that can take it, among those held.
  let firstFocus = -1;
  for (let index = 0; ready && index < Math.min(total, FIRST_WINDOW); index++) {
    const entry = item(index);
    if (entry && availableToPlay(entry)) {
      firstFocus = index;
      break;
    }
  }

  /** Scroll so the card at `index` is fully in view; its row mounts if it was not. */
  const scrollToCard = (index: number, place: 'reveal' | 'top') => {
    const view = scroller.current;
    if (!viewport || !view || index < 0) return;
    const box = cardBox(index, metrics);
    const extent = { offset: gridY + box.y, length: box.height };
    const target =
      place === 'top'
        ? jumpTarget(extent, rem(1.4), Math.max(0, view.scrollHeight - viewport.height))
        : scrollTarget(extent, viewport.height, view.scrollTop, rem(1.4));
    if (target === undefined || target === view.scrollTop) return;
    view.scrollTop = target;
    setScrollTop(target);
  };

  // Back returns to a card that may be far down the grid and not mounted:
  // scroll to it, and it claims focus when it registers.
  useEffect(() => {
    if (restoreIndex >= 0) scrollToCard(restoreIndex, 'reveal');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the grid's geometry settles.
  }, [restoreIndex, viewport, gridY, metrics.columns, metrics.cardHeight]);

  const title = kind === 'movies' ? 'Movies' : 'TV Shows';
  if (!ready) {
    return (
      <ScrollView contentStyle={styles.page}>
        <PageTitle>{title}</PageTitle>
        {error ? <ErrorMessage error={error} /> : loading ? <Loading /> : null}
      </ScrollView>
    );
  }

  /** Focus the letter's first title and put its row at the top (`jumpTarget`). */
  const jumpToKey = (key: AlphabetIndexKey) => {
    jump(key).then(
      (index) => scrollToCard(index ?? -1, 'top'),
      () => undefined, // The strip stays where it is; the next press asks again.
    );
  };

  /** A mounted card's height, the tallest seen. */
  const measureCard = (element: HTMLDivElement | null) => {
    if (!element) return;
    const height = element.offsetHeight;
    if (height > 0 && height > (measuredCardHeight ?? 0)) setMeasuredCardHeight(height);
  };

  const drawn = viewport ? mounted : { first: 0, last: -1 };
  const spacers = rowSpacers(drawn, rows, rowPitch(metrics), rowGap);
  const drawnRows = Array.from({ length: Math.max(0, drawn.last - drawn.first + 1) }, (_, offset) => drawn.first + offset);

  const renderRow = (row: number) => {
    const style = css(styles.row, row > 0 && styles.rowAfterFirst, { height: metrics.cardHeight });
    const from = row * metrics.columns;
    const cards: React.JSX.Element[] = [];
    for (let index = from; index < Math.min(from + metrics.columns, total); index++) {
      const entry = item(index);
      const spacing = index > from ? styles.cardAfterFirst : undefined;
      // Keyed by position: while the catalogue changes two pages may briefly hold one item.
      cards.push(
        entry ? (
          <View key={index} ref={measureCard} style={spacing}>
            <MediaCard
              media={entry}
              addressable
              onSelect={() => onOpen(entry)}
              defaultFocus={index === firstFocus}
              onFocusChange={(focused) => {
                // A card focused while another is awaited is only a stand-in.
                if (!focused || tvFocus.pendingRestore() !== undefined) return;
                onPlace({ id: entry.id, sort, index });
                scrollToCard(index, 'reveal');
              }}
            />
          </View>
        ) : (
          <View key={index} style={css(spacing, { width: cardWidth })} />
        ),
      );
    }
    return (
      <View key={row} style={style}>
        {cards}
      </View>
    );
  };

  return (
    // The strip is a sibling of the scroller, so it stays pinned to the screen edge.
    <View style={styles.screen}>
      <ScrollView ref={scroller} contentStyle={styles.page}>
        {/* `.media-page-title-row { display: flex; align-items: center; justify-content: space-between }` */}
        <View style={styles.titleRow}>
          <PageTitle>{title}</PageTitle>
          <SortControl sorts={LIBRARY_SORTS} value={sort} onChange={onSort} />
        </View>
        {error ? <RefreshError error={error} /> : null}
        <View ref={grid} style={styles.grid}>
          <View style={{ height: spacers.before }} />
          {drawnRows.map(renderRow)}
          <View style={{ height: spacers.after }} />
        </View>
      </ScrollView>
      {indexed ? <AlphabetIndex availableKeys={availableKeys} onSelect={jumpToKey} /> : null}
    </View>
  );
}

/**
 * Rows mounted beyond each edge of the viewport. The row a D-pad press moves
 * to must already have its cards: focus can only land on a registered card.
 */
const OVERSCAN_ROWS = 2;
/** Positions read before the grid knows its geometry: a page, as core reads them. */
const FIRST_WINDOW = 100;
// `.media-grid { gap: 1.4rem 1rem }`, less each card's focus frame. See `layout.rowGap`.
const rowGap = Math.max(rem(0.5), rem(1.4) - CARD_FRAME * 2);
const columnGap = layout.rowGap;
const gridPaddingLeft = pageGutter;
// Keeps clear of the alphabet strip pinned over this edge.
const gridPaddingRight = pageGutter + alphabetStripWidth;

const styles = {
  screen: {
    flex: 1,
  },
  page: {
    paddingTop: rem(1),
    paddingBottom: rem(4),
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: pageGutter + alphabetStripWidth,
  },
  grid: {
    paddingLeft: gridPaddingLeft,
    paddingRight: gridPaddingRight,
  },
  /** One row of cards. */
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  rowAfterFirst: {
    marginTop: rowGap,
  },
  cardAfterFirst: {
    marginLeft: columnGap,
  },
} satisfies Record<string, Style>;
