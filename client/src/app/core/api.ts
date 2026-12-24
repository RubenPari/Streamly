import { Injectable, computed, inject, signal } from '@angular/core';
import { treaty } from '@elysiajs/eden';
import type {
  App,
  DiscoverQuery,
  MediaType,
  PagedResult,
  Provider,
  TmdbGenre,
  TitleCard,
  TitleDetail,
} from '@streamly/api-types';
import { API_URL } from './api-url';
import { withColdStartRetry, type RequestPhase } from './cold-start';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly detail: unknown,
  ) {
    super(`API request failed (${status})`);
    this.name = 'ApiError';
  }
}

interface EdenResult<T> {
  data: T | null;
  error: { status: number; value: unknown } | null;
  status: number;
}

/**
 * Typed API access via Eden treaty (end-to-end types from the Elysia server).
 * Every call goes through cold-start retry; `phase` drives the global
 * "server waking up" banner (last concurrent request wins — fine for MVP).
 */
@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly client = treaty<App>(inject(API_URL));
  private readonly _phase = signal<RequestPhase>('idle');

  readonly phase = this._phase.asReadonly();
  readonly waking = computed(() => this._phase() === 'waking');

  trending() {
    return this.call<PagedResult<TitleCard>>(() => this.client.api.trending.get());
  }

  popularMovies() {
    return this.call<PagedResult<TitleCard>>(() => this.client.api.movies.popular.get());
  }

  popularTv() {
    return this.call<PagedResult<TitleCard>>(() => this.client.api.tv.popular.get());
  }

  topRatedMovies() {
    return this.call<PagedResult<TitleCard>>(() => this.client.api.movies['top-rated'].get());
  }

  topRatedTv() {
    return this.call<PagedResult<TitleCard>>(() => this.client.api.tv['top-rated'].get());
  }

  discover(query: DiscoverQuery) {
    return this.call<PagedResult<TitleCard>>(() => this.client.api.discover.get({ query: query }));
  }

  search(q: string, page = 1) {
    return this.call<PagedResult<TitleCard>>(() => this.client.api.search.get({ query: { q, page } }));
  }

  movie(id: number) {
    return this.call<TitleDetail>(() => this.client.api.movie({ id }).get());
  }

  tv(id: number) {
    return this.call<TitleDetail>(() => this.client.api.tv({ id }).get());
  }

  genres(type: MediaType) {
    return this.call<TmdbGenre[]>(() => this.client.api.genres.get({ query: { type } }));
  }

  providers(type: MediaType) {
    return this.call<Provider[]>(() => this.client.api.providers.get({ query: { type } }));
  }

  private call<T>(fn: () => Promise<unknown>): Promise<T> {
    return withColdStartRetry<T>(
      async () => {
        const { data, error, status } = (await fn()) as EdenResult<T>;
        if (error || data === null) {
          throw new ApiError(status, error?.value ?? 'Empty response');
        }
        return data;
      },
      { onPhase: (phase) => this._phase.set(phase) },
    );
  }
}