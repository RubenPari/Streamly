import { Component, effect, inject, input, model, signal } from '@angular/core';
import type { DiscoverSort, MediaType, Provider, TmdbGenre } from '@streamly/api-types';
import { ApiClient } from '../../core/api';
import { DEFAULT_FILTERS, type TitleFilters } from '../../core/filters';

const RATINGS = [6, 7, 8, 9] as const;

/**
 * Shared filter panel. Full mode (Explore) adds sorting; compact mode is
 * embedded in the Roulette. Two-way bound via the `filters` model signal.
 */
@Component({
  selector: 'app-filter-panel',
  templateUrl: './filter-panel.html',
})
export class FilterPanel {
  readonly filters = model.required<TitleFilters>();
  readonly compact = input(false);

  private readonly api = inject(ApiClient);
  protected readonly ratings = RATINGS;
  protected readonly genres = signal<TmdbGenre[]>([]);
  protected readonly providers = signal<Provider[]>([]);
  private genresRequest = 0;

  constructor() {
    effect(() => {
      const type = this.filters().type;
      void this.loadGenres(type);
    });
    void this.loadProviders();
  }

  protected setTypeFrom(event: Event): void {
    const type: MediaType = (event.target as HTMLSelectElement).value === 'tv' ? 'tv' : 'movie';
    if (type === this.filters().type) return;
    // Movie and TV genre IDs only partially overlap: clear on switch.
    this.filters.update((f) => ({ ...f, type, genres: [] }));
  }

  protected setProviderFrom(event: Event): void {
    const raw = (event.target as HTMLSelectElement).value;
    const provider = raw ? Number(raw) : null;
    this.filters.update((f) => ({ ...f, provider: provider !== null && Number.isFinite(provider) ? provider : null }));
  }

  protected setMinRatingFrom(event: Event): void {
    const raw = (event.target as HTMLSelectElement).value;
    const minRating = raw ? Number(raw) : null;
    this.filters.update((f) => ({
      ...f,
      minRating: minRating !== null && Number.isFinite(minRating) ? minRating : null,
    }));
  }

  protected setSortFrom(event: Event): void {
    const raw = (event.target as HTMLSelectElement).value;
    const sort: DiscoverSort = raw === 'rating' || raw === 'release' ? raw : 'popularity';
    this.filters.update((f) => ({ ...f, sort }));
  }

  protected setYearFromFrom(event: Event): void {
    const yearFrom = this.parseYear(event);
    this.filters.update((f) => ({ ...f, yearFrom }));
  }

  protected setYearToFrom(event: Event): void {
    const yearTo = this.parseYear(event);
    this.filters.update((f) => ({ ...f, yearTo }));
  }

  protected toggleGenre(id: number): void {
    this.filters.update((f) => ({
      ...f,
      genres: f.genres.includes(id) ? f.genres.filter((g) => g !== id) : [...f.genres, id],
    }));
  }

  protected reset(): void {
    this.filters.set({ ...DEFAULT_FILTERS, genres: [] });
  }

  protected genreChipClass(id: number): string {
    const base = 'rounded-full border px-3 py-1 text-xs font-medium transition-colors';
    return this.filters().genres.includes(id)
      ? `${base} border-accent-400 bg-accent-400 text-surface-950`
      : `${base} border-white/10 text-muted hover:border-accent-400 hover:text-ink`;
  }

  private parseYear(event: Event): number | null {
    const raw = (event.target as HTMLInputElement).value.trim();
    if (!raw) return null;
    const year = Number(raw);
    return Number.isInteger(year) && year >= 1800 && year <= 2100 ? year : null;
  }

  private async loadGenres(type: MediaType): Promise<void> {
    const id = ++this.genresRequest;
    try {
      const list = await this.api.genres(type);
      if (id === this.genresRequest) this.genres.set(list);
    } catch {
      if (id === this.genresRequest) this.genres.set([]);
    }
  }

  private async loadProviders(): Promise<void> {
    try {
      this.providers.set(await this.api.providers('movie'));
    } catch {
      this.providers.set([]);
    }
  }
}