import { Injectable, computed, signal } from '@angular/core';
import type { MediaType, TitleCard } from '@streamly/api-types';

export interface LibraryEntry extends TitleCard {
  addedAt: number;
  watched: boolean;
}

const STORAGE_KEY = 'streamly.library.v1';

function isEntry(value: unknown): value is LibraryEntry {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e['id'] === 'number' &&
    (e['type'] === 'movie' || e['type'] === 'tv') &&
    typeof e['title'] === 'string' &&
    typeof e['addedAt'] === 'number' &&
    typeof e['watched'] === 'boolean'
  );
}

function load(): LibraryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isEntry) : [];
  } catch {
    return [];
  }
}

/**
 * Personal library (watchlist + watched) persisted in localStorage.
 * No accounts in the MVP; entries snapshot the TitleCard so the watchlist
 * page renders without API calls.
 */
@Injectable({ providedIn: 'root' })
export class Library {
  private readonly _entries = signal<LibraryEntry[]>(load());

  readonly entries = this._entries.asReadonly();
  readonly toWatch = computed(() => this._entries().filter((e) => !e.watched));
  readonly watched = computed(() => this._entries().filter((e) => e.watched));

  add(card: TitleCard): void {
    this.update((entries) => {
      if (entries.some((e) => e.id === card.id && e.type === card.type)) return entries;
      return [...entries, { ...card, addedAt: Date.now(), watched: false }];
    });
  }

  remove(id: number, type: MediaType): void {
    this.update((entries) => entries.filter((e) => !(e.id === id && e.type === type)));
  }

  toggleWatched(id: number, type: MediaType): void {
    this.update((entries) =>
      entries.map((e) => (e.id === id && e.type === type ? { ...e, watched: !e.watched } : e)),
    );
  }

  isSaved(id: number, type: MediaType): boolean {
    return this._entries().some((e) => e.id === id && e.type === type);
  }

  isWatched(id: number, type: MediaType): boolean {
    return this._entries().some((e) => e.id === id && e.type === type && e.watched);
  }

  private update(fn: (entries: LibraryEntry[]) => LibraryEntry[]): void {
    const next = fn(this._entries());
    this._entries.set(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage full or unavailable: keep the in-memory state.
    }
  }
}