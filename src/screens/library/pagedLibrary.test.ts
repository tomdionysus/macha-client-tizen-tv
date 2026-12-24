import { describe, expect, it } from 'vitest';
import { catalogueKindFor, letterQuery } from './pagedLibrary';

describe('the read that finds a letter', () => {
  it('starts at the first title at or after the letter, in title order', () => {
    expect(letterQuery('movies', 'M')).toEqual({ kind: 'movie', sort: 'title', limit: 20, titleFrom: 'M' });
  });

  it('starts at the top for titles before A', () => {
    expect(letterQuery('shows', 'other')).toEqual({ kind: 'show', sort: 'title', limit: 20, offset: 0 });
  });

  it('names the catalogue kind of each library', () => {
    expect(catalogueKindFor('movies')).toBe('movie');
    expect(catalogueKindFor('shows')).toBe('show');
  });
});
