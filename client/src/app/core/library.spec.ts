import type { TitleCard } from '@streamly/api-types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Library, type LibraryEntry } from './library';

const STORAGE_KEY = 'streamly.library.v1';

const card: TitleCard = {
  id: 550,
  type: 'movie',
  title: 'Fight Club',
  year: '1999',
  posterPath: '/p.jpg',
  backdropPath: '/b.jpg',
  voteAverage: 8.4,
  voteCount: 28000,
  overview: 'Trama.',
};

const tvCard: TitleCard = { ...card, id: 1396, type: 'tv', title: 'Breaking Bad' };

describe('Library', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('adds a card and persists it', () => {
    const library = new Library();
    library.add(card);
    expect(library.entries().length).toBe(1);
    expect(library.toWatch().length).toBe(1);
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as LibraryEntry[];
    expect(stored[0]).toMatchObject({ id: 550, type: 'movie', watched: false });
    expect(typeof stored[0]!.addedAt).toBe('number');
  });

  it('is idempotent: adding the same title twice keeps one entry', () => {
    const library = new Library();
    library.add(card);
    library.add(card);
    expect(library.entries().length).toBe(1);
  });

  it('keeps movie and TV with the same id separate', () => {
    const library = new Library();
    library.add(card);
    library.add({ ...tvCard, id: 550 });
    expect(library.entries().length).toBe(2);
  });

  it('toggleWatched moves entries between the lists', () => {
    const library = new Library();
    library.add(card);
    library.toggleWatched(550, 'movie');
    expect(library.toWatch().length).toBe(0);
    expect(library.watched().length).toBe(1);
    expect(library.isWatched(550, 'movie')).toBe(true);
    library.toggleWatched(550, 'movie');
    expect(library.toWatch().length).toBe(1);
  });

  it('remove deletes the entry', () => {
    const library = new Library();
    library.add(card);
    library.remove(550, 'movie');
    expect(library.entries().length).toBe(0);
    expect(library.isSaved(550, 'movie')).toBe(false);
  });

  it('survives reload (reads persisted state)', () => {
    const first = new Library();
    first.add(card);
    first.toggleWatched(550, 'movie');
    const second = new Library();
    expect(second.watched().length).toBe(1);
    expect(second.watched()[0]!.title).toBe('Fight Club');
  });

  it('recovers from corrupt storage', () => {
    localStorage.setItem(STORAGE_KEY, '{not json');
    const library = new Library();
    expect(library.entries()).toEqual([]);
  });

  it('filters out invalid entries but keeps valid ones', () => {
    const valid: LibraryEntry = { ...card, addedAt: 1, watched: false };
    localStorage.setItem(STORAGE_KEY, JSON.stringify([{ id: 'x' }, valid, null]));
    const library = new Library();
    expect(library.entries().length).toBe(1);
    expect(library.entries()[0]!.id).toBe(550);
  });

  it('keeps in-memory state when storage writes fail', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    const library = new Library();
    library.add(card);
    expect(library.entries().length).toBe(1);
  });
});