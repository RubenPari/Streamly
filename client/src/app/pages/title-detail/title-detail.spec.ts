import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { TitleDetail } from '@streamly/api-types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient, ApiError } from '../../core/api';
import { Library } from '../../core/library';
import { TitleDetailPage } from './title-detail';

const movieDetail: TitleDetail = {
  id: 550,
  type: 'movie',
  title: 'Fight Club',
  originalTitle: 'Fight Club',
  overview: 'Trama italiana.',
  tagline: 'Prima regola: non parlarne.',
  year: '1999',
  posterPath: '/p.jpg',
  backdropPath: '/b.jpg',
  voteAverage: 8.4,
  voteCount: 28000,
  genres: [{ id: 18, name: 'Dramma' }],
  runtimeMinutes: 139,
  seasons: null,
  episodes: null,
  cast: [{ id: 1, name: 'Brad Pitt', character: 'Tyler Durden', profilePath: '/bp.jpg' }],
  trailerKey: 'yt-key',
  providers: {
    link: 'https://www.themoviedb.org/movie/550/watch?locale=IT',
    flatrate: [{ id: 8, name: 'Netflix', logoPath: '/n.jpg' }],
    rent: [{ id: 2, name: 'Apple TV', logoPath: '/a.jpg' }],
    buy: [],
  },
  similar: [
    {
      id: 551,
      type: 'movie',
      title: 'Simile',
      year: '2001',
      posterPath: null,
      backdropPath: null,
      voteAverage: 7,
      voteCount: 100,
      overview: '',
    },
  ],
};

const tvDetail: TitleDetail = {
  ...movieDetail,
  id: 1396,
  type: 'tv',
  title: 'Breaking Bad',
  originalTitle: 'Breaking Bad',
  year: '2008',
  runtimeMinutes: null,
  seasons: 5,
  episodes: 62,
  providers: { link: null, flatrate: [], rent: [], buy: [] },
  trailerKey: null,
  cast: [],
  similar: [],
  overview: '',
  tagline: null,
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

async function setup(type: 'movie' | 'tv' = 'movie', id = '550') {
  const api = {
    movie: vi.fn().mockResolvedValue(movieDetail),
    tv: vi.fn().mockResolvedValue(tvDetail),
  };
  await TestBed.configureTestingModule({
    imports: [TitleDetailPage],
    providers: [provideRouter([]), { provide: ApiClient, useValue: api }],
  }).compileComponents();
  const fixture = TestBed.createComponent(TitleDetailPage);
  fixture.componentRef.setInput('mediaType', type);
  fixture.componentRef.setInput('id', id);
  fixture.detectChanges();
  await flush();
  fixture.detectChanges();
  return { api, fixture, el: fixture.nativeElement as HTMLElement };
}

describe('TitleDetailPage', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
  });

  it('renders a movie detail with providers, trailer, cast and similar', async () => {
    const { api, el } = await setup();
    expect(api.movie).toHaveBeenCalledWith(550);
    expect(api.tv).not.toHaveBeenCalled();
    const text = el.textContent ?? '';
    expect(text).toContain('Fight Club');
    expect(text).toContain('1999');
    expect(text).toContain('★ 8.4');
    expect(text).toContain('2h 19min');
    expect(text).toContain('Trama italiana.');
    expect(text).toContain('Dramma');
    expect(text).toContain('Streaming');
    expect(text).toContain('Netflix');
    expect(text).toContain('Noleggio');
    expect(text).toContain('Apple TV');
    expect(text).not.toContain('Acquisto');
    expect(text).toContain('Brad Pitt');
    expect(text).toContain('Tyler Durden');
    expect(text).toContain('Simile');

    const iframe = el.querySelector('iframe') as HTMLIFrameElement;
    expect(iframe.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/yt-key');

    const link = el.querySelector('aside a[target="_blank"]') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('https://www.themoviedb.org/movie/550/watch?locale=IT');
    expect(link.getAttribute('rel')).toContain('noopener');
  });

  it('renders a TV detail with seasons and episodes', async () => {
    const { api, el } = await setup('tv', '1396');
    expect(api.tv).toHaveBeenCalledWith(1396);
    expect(api.movie).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Breaking Bad');
    expect(el.textContent).toContain('5 stagioni · 62 episodi');
  });

  it('degrades gracefully when overview, providers, trailer, cast and similar are missing', async () => {
    const { el } = await setup('tv', '1396');
    const text = el.textContent ?? '';
    expect(text).toContain('Trama non disponibile.');
    expect(text).toContain('Non risulta disponibile in streaming, noleggio o acquisto in Italia.');
    expect(el.querySelector('iframe')).toBeNull();
    expect(el.querySelector('aside a[target="_blank"]')).toBeNull();
    expect(text).not.toContain('Cast principale');
    expect(text).not.toContain('Titoli simili');
  });

  it('toggles watchlist and watched state', async () => {
    const { el } = await setup();
    const buttons = () => Array.from(el.querySelectorAll('article button')) as HTMLButtonElement[];
    const save = buttons().find((b) => b.textContent?.includes('Aggiungi alla watchlist'))!;
    save.click();
    await flush();
    const library = TestBed.inject(Library);
    expect(library.isSaved(550, 'movie')).toBe(true);

    const watched = buttons().find((b) => b.textContent?.includes('Segna come già visto'))!;
    watched.click();
    await flush();
    expect(library.isWatched(550, 'movie')).toBe(true);
  });

  it('marks a not-in-library title as watched when requested', async () => {
    const { el } = await setup();
    const watched = Array.from(el.querySelectorAll('article button')).find((b) =>
      b.textContent?.includes('Segna come già visto'),
    ) as HTMLButtonElement;
    watched.click();
    const library = TestBed.inject(Library);
    expect(library.isSaved(550, 'movie')).toBe(true);
    expect(library.isWatched(550, 'movie')).toBe(true);
  });

  it('shows a not-found state on 404', async () => {
    const api = {
      movie: vi.fn().mockRejectedValue(new ApiError(404, null)),
      tv: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [TitleDetailPage],
      providers: [provideRouter([]), { provide: ApiClient, useValue: api }],
    }).compileComponents();
    const fixture = TestBed.createComponent(TitleDetailPage);
    fixture.componentRef.setInput('mediaType', 'movie');
    fixture.componentRef.setInput('id', '999999');
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Titolo non trovato');
  });

  it('shows an error state with a working retry', async () => {
    const api = {
      movie: vi.fn().mockRejectedValueOnce(new ApiError(502, null)).mockResolvedValue(movieDetail),
      tv: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [TitleDetailPage],
      providers: [provideRouter([]), { provide: ApiClient, useValue: api }],
    }).compileComponents();
    const fixture = TestBed.createComponent(TitleDetailPage);
    fixture.componentRef.setInput('mediaType', 'movie');
    fixture.componentRef.setInput('id', '550');
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Impossibile caricare la scheda');

    const retry = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Riprova'),
    ) as HTMLButtonElement;
    retry.click();
    await flush();
    fixture.detectChanges();
    expect(el.textContent).toContain('Fight Club');
  });
});