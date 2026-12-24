import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { TitleCard, TitleDetail } from '@streamly/api-types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '../../core/api';
import { Library } from '../../core/library';
import { RouletteEmptyError, RouletteService } from '../../core/roulette';
import { Roulette } from './roulette';

const movie: TitleCard = {
  id: 550,
  type: 'movie',
  title: 'Fight Club',
  year: '1999',
  posterPath: '/p.jpg',
  backdropPath: '/b.jpg',
  voteAverage: 8.4,
  voteCount: 28000,
  overview: 'Trama italiana.',
};

const other: TitleCard = { ...movie, id: 551, title: 'Altro titolo', posterPath: '/o.jpg' };

const detail: TitleDetail = {
  ...movie,
  originalTitle: 'Fight Club',
  tagline: null,
  genres: [],
  runtimeMinutes: 139,
  seasons: null,
  episodes: null,
  cast: [],
  trailerKey: null,
  providers: {
    link: null,
    flatrate: [{ id: 8, name: 'Netflix', logoPath: null }],
    rent: [],
    buy: [],
  },
  similar: [],
};

async function setup() {
  const api = {
    genres: vi.fn().mockResolvedValue([{ id: 18, name: 'Dramma' }]),
    providers: vi.fn().mockResolvedValue([{ id: 8, name: 'Netflix', logoPath: null }]),
    movie: vi.fn().mockResolvedValue(detail),
    tv: vi.fn().mockResolvedValue(detail),
  };
  const service = { draw: vi.fn() };
  await TestBed.configureTestingModule({
    imports: [Roulette],
    providers: [
      provideRouter([]),
      { provide: ApiClient, useValue: api },
      { provide: RouletteService, useValue: service },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(Roulette);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const button = (label: string) =>
    Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(label),
    ) as HTMLButtonElement;
  return { api, service, fixture, el, button };
}

describe('Roulette', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('spins, then reveals the drawn title with its providers', async () => {
    const ctx = await setup();
    ctx.service.draw.mockResolvedValue({ result: movie, pool: [other, movie] });

    ctx.button('Gira la roulette').click();
    expect(ctx.service.draw).toHaveBeenCalledWith(
      expect.objectContaining({ qualityFloor: true, includeWatched: false }),
      expect.any(Set),
    );

    await vi.advanceTimersByTimeAsync(0);
    ctx.fixture.detectChanges();
    expect(ctx.el.textContent).toContain('Sto mescolando');

    await vi.advanceTimersByTimeAsync(1400);
    await vi.advanceTimersByTimeAsync(0);
    ctx.fixture.detectChanges();

    const text = ctx.el.textContent ?? '';
    expect(text).toContain('La roulette ha scelto');
    expect(text).toContain('Fight Club');
    expect(ctx.api.movie).toHaveBeenCalledWith(550);
    expect(text).toContain('Netflix');
  });

  it('skips the animation under prefers-reduced-motion', async () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
      })),
    });
    try {
      const ctx = await setup();
      ctx.service.draw.mockResolvedValue({ result: movie, pool: [other, movie] });
      ctx.button('Gira la roulette').click();
      await vi.advanceTimersByTimeAsync(0);
      ctx.fixture.detectChanges();
      expect(ctx.el.textContent).toContain('La roulette ha scelto');
      expect(ctx.el.textContent).not.toContain('Sto mescolando');
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: undefined,
      });
    }
  });

  it('passes the compact filters and toggles to the draw, with watched keys from the library', async () => {
    const ctx = await setup();
    ctx.service.draw.mockResolvedValue({ result: movie, pool: [movie] });

    const library = TestBed.inject(Library);
    const watchedTv: TitleCard = { ...movie, id: 1396, type: 'tv', title: 'Breaking Bad' };
    library.add(watchedTv);
    library.toggleWatched(1396, 'tv');

    ctx.button('Filtri').click();
    ctx.fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    ctx.fixture.detectChanges();

    const checkboxes = Array.from(
      ctx.el.querySelectorAll('input[type="checkbox"]'),
    ) as HTMLInputElement[];
    expect(checkboxes.length).toBe(2);
    checkboxes[0]!.checked = false;
    checkboxes[0]!.dispatchEvent(new Event('change'));
    checkboxes[1]!.checked = true;
    checkboxes[1]!.dispatchEvent(new Event('change'));
    ctx.fixture.detectChanges();

    ctx.button('Gira la roulette').click();
    expect(ctx.service.draw).toHaveBeenCalledWith(
      expect.objectContaining({ qualityFloor: false, includeWatched: true }),
      new Set(['tv:1396']),
    );
  });

  it('shows the empty state when nothing matches', async () => {
    const ctx = await setup();
    ctx.service.draw.mockRejectedValue(new RouletteEmptyError());
    ctx.button('Gira la roulette').click();
    await vi.advanceTimersByTimeAsync(0);
    ctx.fixture.detectChanges();
    expect(ctx.el.textContent).toContain('Nessun titolo trovato con questi filtri');
  });

  it('shows the error state on unexpected failures', async () => {
    const ctx = await setup();
    ctx.service.draw.mockRejectedValue(new Error('boom'));
    ctx.button('Gira la roulette').click();
    await vi.advanceTimersByTimeAsync(0);
    ctx.fixture.detectChanges();
    expect(ctx.el.textContent).toContain("Impossibile completare l'estrazione");
  });

  it('adds the result to the watchlist and re-rolls with Rigira', async () => {
    const ctx = await setup();
    ctx.service.draw.mockResolvedValue({ result: movie, pool: [movie] });

    ctx.button('Gira la roulette').click();
    await vi.advanceTimersByTimeAsync(1500);
    await vi.advanceTimersByTimeAsync(0);
    ctx.fixture.detectChanges();

    ctx.button('Aggiungi alla watchlist').click();
    ctx.fixture.detectChanges();
    expect(TestBed.inject(Library).isSaved(550, 'movie')).toBe(true);
    expect(ctx.el.textContent).toContain('Nella watchlist');

    ctx.button('Rigira').click();
    expect(ctx.service.draw).toHaveBeenCalledTimes(2);
  });
});