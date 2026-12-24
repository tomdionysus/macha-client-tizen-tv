import { describe, expect, it } from 'vitest';
import { cardBox, columnsFor, mountedRows, rowCount, rowSpacers, type GridMetrics } from './gridWindow';

const metrics: GridMetrics = { columns: 7, cardWidth: 150, cardHeight: 280, columnGap: 10, rowGap: 20 };

describe('columnsFor', () => {
  it('fits as many cards and gaps as the width holds', () => {
    // 7 cards and 6 gaps: 1110.
    expect(columnsFor(1110, 150, 10)).toBe(7);
    expect(columnsFor(1109, 150, 10)).toBe(6);
  });

  it('is at least one before the width is known', () => {
    expect(columnsFor(0, 150, 10)).toBe(1);
    expect(columnsFor(100, 150, 10)).toBe(1);
  });
});

describe('rowCount', () => {
  it('counts a part row', () => {
    expect(rowCount(15, 7)).toBe(3);
    expect(rowCount(14, 7)).toBe(2);
    expect(rowCount(0, 7)).toBe(0);
  });
});

describe('cardBox', () => {
  it('places a card by its row and column', () => {
    expect(cardBox(0, metrics)).toEqual({ x: 0, y: 0, width: 150, height: 280 });
    expect(cardBox(9, metrics)).toEqual({ x: 320, y: 300, width: 150, height: 280 });
  });
});

describe('mountedRows', () => {
  const base = { viewportHeight: 600, gridTop: 100, pitch: 300, rows: 60, overscan: 2 };

  it('mounts the visible rows and the overscan, clamped to the grid', () => {
    // At the top the viewport shows rows 0 to 1 (content 0 to 600, grid from 100).
    expect(mountedRows({ ...base, scrollTop: 0 })).toEqual({ first: 0, last: 3 });
  });

  it('follows the scroll', () => {
    // Content 3100 to 3700 is grid 3000 to 3600: rows 10 to 12.
    expect(mountedRows({ ...base, scrollTop: 3100 })).toEqual({ first: 8, last: 14 });
  });

  it('stops at the last row', () => {
    expect(mountedRows({ ...base, scrollTop: 17_600 })).toEqual({ first: 56, last: 59 });
  });

  it('mounts nothing for an empty grid', () => {
    expect(mountedRows({ ...base, rows: 0, scrollTop: 0 })).toEqual({ first: 0, last: -1 });
  });
});

describe('rowSpacers', () => {
  /** Where the grid ends: every row, and a gap between each. */
  const height = 60 * 300 - 20;
  /** The drawn rows' height, the first row alone having no gap above it. */
  const drawn = (first: number, last: number) => (last - first + 1) * 300 - (first === 0 ? 20 : 0);

  it('keeps the grid one height wherever it is scrolled to', () => {
    for (const [first, last] of [[0, 3], [1, 5], [8, 14], [56, 59], [0, 59]] as const) {
      const { before, after } = rowSpacers({ first, last }, 60, 300, 20);
      expect(before + drawn(first, last) + after).toBe(height);
    }
  });

  it('puts the first drawn row where `cardBox` says its cards are', () => {
    // The row's own gap follows the box above it.
    expect(rowSpacers({ first: 8, last: 14 }, 60, 300, 20).before + 20).toBe(cardBox(8 * 7, metrics).y);
  });

  it('is all one box when no row is drawn, and nothing for an empty grid', () => {
    expect(rowSpacers({ first: 0, last: -1 }, 60, 300, 20)).toEqual({ before: 0, after: height });
    expect(rowSpacers({ first: 0, last: -1 }, 0, 300, 20)).toEqual({ before: 0, after: 0 });
  });
});
