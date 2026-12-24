import { Component, ElementRef, HostListener, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { TitleCard } from '@streamly/api-types';
import { ApiClient } from '../../core/api';
import { posterUrl } from '../../core/images';

const MAX_SUGGESTIONS = 7;
const DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 2;

/**
 * Navbar search: debounced instant dropdown (top results) + full results
 * page on Enter. Keyboard: ArrowUp/Down, Enter, Escape; closes on outside click.
 */
@Component({
  selector: 'app-search-box',
  imports: [RouterLink],
  templateUrl: './search-box.html',
})
export class SearchBox {
  private readonly api = inject(ApiClient);
  private readonly router = inject(Router);
  private readonly elementRef = inject(ElementRef<HTMLElement>);

  protected readonly query = signal('');
  protected readonly results = signal<TitleCard[]>([]);
  protected readonly state = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  protected readonly open = signal(false);
  protected readonly activeIndex = signal(-1);
  protected readonly posterUrl = posterUrl;

  protected readonly showDropdown = computed(
    () => this.open() && this.state() !== 'idle',
  );

  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private searchId = 0;

  protected onInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.query.set(value);
    this.activeIndex.set(-1);
    this.open.set(true);
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    const trimmed = value.trim();
    if (trimmed.length < MIN_QUERY_LENGTH) {
      this.searchId++;
      this.state.set('idle');
      this.results.set([]);
      return;
    }
    this.debounceTimer = setTimeout(() => void this.runSearch(trimmed), DEBOUNCE_MS);
  }

  protected onFocus(): void {
    if (this.query().trim().length >= MIN_QUERY_LENGTH && this.state() !== 'idle') {
      this.open.set(true);
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.close();
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const items = this.results();
      if (!this.showDropdown() || items.length === 0) return;
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      const next = (this.activeIndex() + delta + items.length) % items.length;
      this.activeIndex.set(next);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const active = this.results()[this.activeIndex()];
      if (active && this.showDropdown()) {
        this.goToDetail(active);
      } else {
        this.submit();
      }
    }
  }

  protected submit(): void {
    const q = this.query().trim();
    if (q.length < MIN_QUERY_LENGTH) return;
    this.close();
    void this.router.navigate(['/search'], { queryParams: { q } });
  }

  protected goToDetail(card: TitleCard): void {
    this.close();
    void this.router.navigate([card.type === 'movie' ? '/movie' : '/tv', card.id]);
  }

  protected close(): void {
    this.open.set(false);
    this.activeIndex.set(-1);
  }

  protected optionClass(index: number): string {
    const base = 'flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors';
    return index === this.activeIndex() ? `${base} bg-surface-800` : `${base} hover:bg-surface-800`;
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target as Node)) {
      this.close();
    }
  }

  private async runSearch(q: string): Promise<void> {
    const id = ++this.searchId;
    this.state.set('loading');
    try {
      const res = await this.api.search(q);
      if (id !== this.searchId) return;
      this.results.set(res.results.slice(0, MAX_SUGGESTIONS));
      this.state.set('ready');
    } catch {
      if (id !== this.searchId) return;
      this.results.set([]);
      this.state.set('error');
    }
  }
}