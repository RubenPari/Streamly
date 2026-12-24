import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import type { PagedResult, TitleCard } from '@streamly/api-types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '../../core/api';
import { SearchBox } from './search-box';

const movie: TitleCard = {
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

const tv: TitleCard = {
  id: 1396,
  type: 'tv',
  title: 'Breaking Bad',
  year: '2008',
  posterPath: '/bb.jpg',
  backdropPath: '/bbb.jpg',
  voteAverage: 8.9,
  voteCount: 12000,
  overview: 'Trama.',
};

const paged: PagedResult<TitleCard> = { page: 1, totalPages: 1, totalResults: 2, results: [movie, tv] };

async function setup() {
  const api = { search: vi.fn().mockResolvedValue(paged) };
  await TestBed.configureTestingModule({
    imports: [SearchBox],
    providers: [provideRouter([]), { provide: ApiClient, useValue: api }],
  }).compileComponents();
  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(SearchBox);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const input = el.querySelector('input') as HTMLInputElement;
  return { api, fixture, navigate, el, input };
}

function type(fixture: { detectChanges(): void }, input: HTMLInputElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event('input'));
  fixture.detectChanges();
}

function key(fixture: { detectChanges(): void }, input: HTMLInputElement, k: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: k, cancelable: true });
  input.dispatchEvent(event);
  fixture.detectChanges();
  return event;
}

async function loadResults(
  ctx: Awaited<ReturnType<typeof setup>>,
  q = 'fight',
): Promise<void> {
  type(ctx.fixture, ctx.input, q);
  await vi.advanceTimersByTimeAsync(300);
  ctx.fixture.detectChanges();
}

describe('SearchBox', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces input by 300ms', async () => {
    const ctx = await setup();
    await loadResults(ctx);
    expect(ctx.api.search).toHaveBeenCalledTimes(1);
    expect(ctx.api.search).toHaveBeenCalledWith('fight');
    expect(ctx.el.querySelector('#search-suggestions')?.textContent).toContain('Fight Club');
  });

  it('does not search before the debounce elapses', async () => {
    const { api, fixture, input } = await setup();
    type(fixture, input, 'fight');
    await vi.advanceTimersByTimeAsync(299);
    expect(api.search).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(api.search).toHaveBeenCalledTimes(1);
  });

  it('coalesces rapid typing into one request with the last value', async () => {
    const { api, fixture, input } = await setup();
    type(fixture, input, 'f');
    await vi.advanceTimersByTimeAsync(100);
    type(fixture, input, 'fi');
    await vi.advanceTimersByTimeAsync(100);
    type(fixture, input, 'fight');
    await vi.advanceTimersByTimeAsync(300);
    expect(api.search).toHaveBeenCalledTimes(1);
    expect(api.search).toHaveBeenCalledWith('fight');
  });

  it('ignores queries shorter than 2 characters', async () => {
    const { api, fixture, input } = await setup();
    type(fixture, input, 'f');
    await vi.advanceTimersByTimeAsync(300);
    expect(api.search).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('#search-suggestions')).toBeNull();
  });

  it('navigates the keyboard: arrows move the active option, Enter opens it', async () => {
    const ctx = await setup();
    await loadResults(ctx);
    const down = key(ctx.fixture, ctx.input, 'ArrowDown');
    expect(down.defaultPrevented).toBe(true);
    key(ctx.fixture, ctx.input, 'ArrowDown');
    key(ctx.fixture, ctx.input, 'Enter');
    expect(ctx.navigate).toHaveBeenCalledWith(['/tv', 1396]);
  });

  it('wraps around with ArrowUp', async () => {
    const ctx = await setup();
    await loadResults(ctx);
    key(ctx.fixture, ctx.input, 'ArrowUp');
    key(ctx.fixture, ctx.input, 'Enter');
    expect(ctx.navigate).toHaveBeenCalledWith(['/movie', 550]);
  });

  it('Enter without an active option opens the full results page', async () => {
    const ctx = await setup();
    type(ctx.fixture, ctx.input, 'fight');
    key(ctx.fixture, ctx.input, 'Enter');
    expect(ctx.navigate).toHaveBeenCalledWith(['/search'], { queryParams: { q: 'fight' } });
  });

  it('Escape closes the dropdown', async () => {
    const ctx = await setup();
    await loadResults(ctx);
    expect(ctx.el.querySelector('#search-suggestions')).not.toBeNull();
    key(ctx.fixture, ctx.input, 'Escape');
    expect(ctx.el.querySelector('#search-suggestions')).toBeNull();
  });

  it('closes on outside click', async () => {
    const ctx = await setup();
    await loadResults(ctx);
    expect(ctx.el.querySelector('#search-suggestions')).not.toBeNull();
    document.body.click();
    ctx.fixture.detectChanges();
    expect(ctx.el.querySelector('#search-suggestions')).toBeNull();
  });

  it('shows a no-results message', async () => {
    const { api, fixture, input, el } = await setup();
    api.search.mockResolvedValue({ page: 1, totalPages: 0, totalResults: 0, results: [] });
    type(fixture, input, 'zzzz');
    await vi.advanceTimersByTimeAsync(300);
    fixture.detectChanges();
    expect(el.querySelector('#search-suggestions')?.textContent).toContain('Nessun risultato');
  });

  it('limits suggestions to 7 and links to detail pages', async () => {
    const { api, fixture, input, el } = await setup();
    const many = Array.from({ length: 10 }, (_, i) => ({ ...movie, id: 100 + i, title: `Film ${i}` }));
    api.search.mockResolvedValue({ page: 1, totalPages: 1, totalResults: 10, results: many });
    type(fixture, input, 'film');
    await vi.advanceTimersByTimeAsync(300);
    fixture.detectChanges();
    const links = Array.from(el.querySelectorAll('a[role="option"]')) as HTMLAnchorElement[];
    expect(links.length).toBe(7);
    expect(links[0]!.getAttribute('href')).toBe('/movie/100');
  });
});