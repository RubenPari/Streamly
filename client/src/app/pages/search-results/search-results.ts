import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { MediaType, PagedResult, TitleCard } from '@streamly/api-types';
import { TitleCardComponent } from '../../components/title-card/title-card';
import { ApiClient } from '../../core/api';

type Tab = 'all' | MediaType;

@Component({
  selector: 'app-search-results',
  imports: [TitleCardComponent],
  templateUrl: './search-results.html',
})
export class SearchResults {
  private readonly api = inject(ApiClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly query = signal('');
  protected readonly page = signal(1);
  protected readonly tab = signal<Tab>('all');
  protected readonly result = signal<PagedResult<TitleCard> | null>(null);
  protected readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  protected readonly skeletons = Array.from({ length: 12 }, (_, i) => i);

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.min(this.result()?.totalPages ?? 1, 500)),
  );
  protected readonly visible = computed(() => {
    const res = this.result();
    if (!res) return [];
    const tab = this.tab();
    return tab === 'all' ? res.results : res.results.filter((r) => r.type === tab);
  });

  protected tabClass(active: boolean): string {
    const base = 'rounded-full px-4 py-1.5 text-sm font-semibold transition-colors';
    return active
      ? `${base} bg-accent-400 text-surface-950`
      : `${base} bg-surface-800 text-muted hover:text-ink`;
  }

  private requestId = 0;

  constructor() {
    // The URL is the single source of truth (q + page drive the load).
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const q = (params.get('q') ?? '').trim();
      const page = Math.max(1, Number(params.get('page') ?? '1') || 1);
      this.query.set(q);
      this.page.set(page);
      if (!q) {
        this.result.set(null);
        this.state.set('idle');
        return;
      }
      void this.load(q, page);
    });
  }

  protected setTab(tab: Tab): void {
    this.tab.set(tab);
  }

  protected goToPage(next: number): void {
    const clamped = Math.min(Math.max(1, next), this.totalPages());
    if (clamped === this.page()) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: this.query(), page: clamped > 1 ? clamped : null },
      replaceUrl: true,
    });
  }

  private async load(q: string, page: number): Promise<void> {
    const id = ++this.requestId;
    this.state.set('loading');
    try {
      const res = await this.api.search(q, page);
      if (id !== this.requestId) return;
      this.result.set(res);
      this.state.set('ready');
    } catch {
      if (id !== this.requestId) return;
      this.state.set('error');
    }
  }
}