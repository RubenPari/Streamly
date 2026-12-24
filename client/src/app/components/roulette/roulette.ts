import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { TitleCard, WatchAvailability } from '@streamly/api-types';
import { ApiClient } from '../../core/api';
import { DEFAULT_FILTERS, type TitleFilters } from '../../core/filters';
import { posterUrl, providerLogoUrl } from '../../core/images';
import { Library } from '../../core/library';
import {
  DEFAULT_ROULETTE_OPTIONS,
  RouletteEmptyError,
  RouletteService,
  titleKey,
  type RouletteDraw,
  type RouletteOptions,
} from '../../core/roulette';
import { FilterPanel } from '../filter-panel/filter-panel';

const SPIN_INTERVAL_MS = 80;
const SPIN_DURATION_MS = 1400;

type RouletteState = 'idle' | 'searching' | 'spinning' | 'result' | 'empty' | 'error';
type ProviderState = 'idle' | 'loading' | 'ready' | 'error';

/**
 * Signature feature: random movie/TV picker with optional filters, a quality
 * floor (vote_count >= 100) and watched titles excluded by default.
 * Slot-machine poster spin respects prefers-reduced-motion.
 */
@Component({
  selector: 'app-roulette',
  imports: [FilterPanel, RouterLink],
  templateUrl: './roulette.html',
})
export class Roulette {
  private readonly service = inject(RouletteService);
  private readonly library = inject(Library);
  private readonly api = inject(ApiClient);

  protected readonly options = signal<RouletteOptions>({
    ...DEFAULT_ROULETTE_OPTIONS,
    filters: { ...DEFAULT_FILTERS, genres: [] },
  });
  protected readonly showFilters = signal(false);
  protected readonly state = signal<RouletteState>('idle');
  protected readonly result = signal<TitleCard | null>(null);
  protected readonly providers = signal<WatchAvailability | null>(null);
  protected readonly providerState = signal<ProviderState>('idle');
  protected readonly spinPoster = signal<string | null>(null);
  protected readonly posterUrl = posterUrl;
  protected readonly providerLogoUrl = providerLogoUrl;

  protected readonly busy = computed(
    () => this.state() === 'searching' || this.state() === 'spinning',
  );
  protected readonly saved = computed(() => {
    const r = this.result();
    return r ? this.library.isSaved(r.id, r.type) : false;
  });
  protected readonly activeFilterCount = computed(() => {
    const f = this.options().filters;
    return (
      (f.type !== DEFAULT_FILTERS.type ? 1 : 0) +
      (f.genres.length > 0 ? 1 : 0) +
      (f.yearFrom !== null ? 1 : 0) +
      (f.yearTo !== null ? 1 : 0) +
      (f.provider !== null ? 1 : 0) +
      (f.minRating !== null ? 1 : 0)
    );
  });

  private runId = 0;
  private spinInterval: ReturnType<typeof setInterval> | null = null;
  private spinTimeout: ReturnType<typeof setTimeout> | null = null;

  protected setFilters(filters: TitleFilters): void {
    this.options.update((o) => ({ ...o, filters }));
  }

  protected setQualityFloor(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.options.update((o) => ({ ...o, qualityFloor: checked }));
  }

  protected setIncludeWatched(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.options.update((o) => ({ ...o, includeWatched: checked }));
  }

  protected toggleFilters(): void {
    this.showFilters.update((v) => !v);
  }

  protected async spin(): Promise<void> {
    if (this.busy()) return;
    const run = ++this.runId;
    this.clearTimers();
    const options = this.options();
    const watched = new Set(this.library.watched().map(titleKey));
    this.result.set(null);
    this.providers.set(null);
    this.providerState.set('idle');
    this.spinPoster.set(null);
    this.state.set('searching');
    try {
      const draw = await this.service.draw(options, watched);
      if (run !== this.runId) return;
      await this.reveal(draw, run);
    } catch (error) {
      if (run !== this.runId) return;
      this.state.set(error instanceof RouletteEmptyError ? 'empty' : 'error');
    }
  }

  protected toggleSaved(): void {
    const r = this.result();
    if (!r) return;
    if (this.library.isSaved(r.id, r.type)) {
      this.library.remove(r.id, r.type);
    } else {
      this.library.add(r);
    }
  }

  private async reveal(draw: RouletteDraw, run: number): Promise<void> {
    const posters = draw.pool
      .map((c) => c.posterPath)
      .filter((p): p is string => p !== null && p.length > 0);
    if (posters.length === 0 || this.prefersReducedMotion()) {
      this.finish(draw.result, run);
      return;
    }
    this.state.set('spinning');
    let index = 0;
    this.spinPoster.set(posters[0] ?? null);
    await new Promise<void>((resolve) => {
      this.spinInterval = setInterval(() => {
        index = (index + 1) % posters.length;
        this.spinPoster.set(posters[index] ?? null);
      }, SPIN_INTERVAL_MS);
      this.spinTimeout = setTimeout(() => {
        this.clearTimers();
        resolve();
      }, SPIN_DURATION_MS);
    });
    if (run !== this.runId) return;
    this.finish(draw.result, run);
  }

  private finish(card: TitleCard, run: number): void {
    this.spinPoster.set(null);
    this.result.set(card);
    this.state.set('result');
    this.providerState.set('loading');
    void this.loadProviders(card, run);
  }

  private async loadProviders(card: TitleCard, run: number): Promise<void> {
    try {
      const detail =
        card.type === 'movie' ? await this.api.movie(card.id) : await this.api.tv(card.id);
      if (run !== this.runId) return;
      this.providers.set(detail.providers);
      this.providerState.set('ready');
    } catch {
      if (run !== this.runId) return;
      this.providerState.set('error');
    }
  }

  private clearTimers(): void {
    if (this.spinInterval !== null) {
      clearInterval(this.spinInterval);
      this.spinInterval = null;
    }
    if (this.spinTimeout !== null) {
      clearTimeout(this.spinTimeout);
      this.spinTimeout = null;
    }
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }
}