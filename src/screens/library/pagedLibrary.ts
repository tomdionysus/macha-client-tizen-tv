import type { AlphabetIndexKey, CataloguePageQuery, MediaSortKey } from '@machafoundation/core';

export type LibraryKind = 'movies' | 'shows';

export function catalogueKindFor(kind: LibraryKind): CataloguePageQuery['kind'] {
  return kind === 'movies' ? 'movie' : 'show';
}

/** Titles read at a letter, to find one that can take focus. */
const LETTER_READ = 20;

/**
 * The short read that finds where a letter starts in a title-sorted list: its
 * answer's `offset` is the first item's position. `other` (digits and
 * anything else before A) is the top of the list.
 */
export function letterQuery(kind: LibraryKind, key: AlphabetIndexKey): CataloguePageQuery {
  const query: CataloguePageQuery = { kind: catalogueKindFor(kind), sort: 'title', limit: LETTER_READ };
  return key === 'other' ? { ...query, offset: 0 } : { ...query, titleFrom: key };
}

/** Where focus was in a list, under the sort it was in, and on what. */
export interface LibraryPlace {
  id: string;
  sort: MediaSortKey;
  index: number;
}
