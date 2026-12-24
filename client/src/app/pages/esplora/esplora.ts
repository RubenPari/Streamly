import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import type { PagedResult, TitleCard } from '@streamly/api-types';
import { FilterPanel } from '../../components/filter-panel/filter-panel';
import { TitleCardComponent } from '../../components/title-card/title-card';
import { ApiClient } from '../../core/api';
import {
  DEFAULT_FILTERS,
  filtersFromParams,
  filtersToDiscoverQuery,
  filtersToParams,
  pageFromParams,
  type TitleFilters,
} from '../../core/filters';

@Component({
  selector: 'app-esplora',
  imports: [FilterPanel, TitleCardComponent],
  templateUrl: './esplora.html',
})
export class Esplora implements OnInit {
  private readonly api = inject(ApiClient);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly filters = signal<TitleFilters>(DEFAULT_FILTERS);
  protected readonly page = signal(1);
  protected readonly result = signal<PagedResult<TitleCard> | null>(null);
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly totalPages = computed(() =>
    Math.max(1, Math.min(this.result()?.totalPages ?? 1, 500)),
  );
  protected readonly skeletons = Array.from({ length: 12 }, (_, i) => i);

  private requestId = 0;

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const raw: Record<string, string | null> = {};
    params.keys.forEach((key) => {
      raw[key] = params.get(key);
    });
    this.filters.set(filtersFromParams(raw));
    this.page.set(pageFromParams(raw));
    void this.load();
  }

  protected applyFilters(next: TitleFilters): void {
    this.filters.set(next);
    this.page.set(1);
    this.syncUrl();
    void this.load();
  }

  protected goToPage(next: number): void {
    const clamped = Math.min(Math.max(1, next), this.totalPages());
    if (clamped === this.page()) return;
    this.page.set(clamped);
    this.syncUrl();
    void this.load();
  }

  protected async load(): Promise<void> {
    const id = ++this.requestId;
    this.state.set('loading');
    try {
      const result = await this.api.discover(filtersToDiscoverQuery(this.filters(), this.page()));
      if (id !== this.requestId) return;
      this.result.set(result);
      this.state.set('ready');
    } catch {
      if (id !== this.requestId) return;
      this.state.set('error');
    }
  }

  private syncUrl(): void {
    const params = filtersToParams(this.filters(), this.page());
    const queryParams: Record<string, string | number> = {};
    for (const [key, value] of Object.entries(params)) {
      if (value !== null) queryParams[key] = value;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      replaceUrl: true,
    });
  }
}