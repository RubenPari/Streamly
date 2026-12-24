import { Component, inject } from '@angular/core';
import type { PagedResult, TitleCard } from '@streamly/api-types';
import { ContentRow } from '../../components/content-row/content-row';
import { Roulette } from '../../components/roulette/roulette';
import { ApiClient } from '../../core/api';

// TMDB provider IDs for the Italian market.
const PROVIDERS = {
  netflix: 8,
  primeVideo: 119,
  disneyPlus: 337,
  appleTvPlus: 350,
} as const;

@Component({
  selector: 'app-home',
  imports: [ContentRow, Roulette],
  templateUrl: './home.html',
})
export class Home {
  private readonly api = inject(ApiClient);

  protected readonly rows: { title: string; loader: () => Promise<PagedResult<TitleCard>> }[] = [
    { title: 'Trending oggi', loader: () => this.api.trending() },
    { title: 'Film popolari', loader: () => this.api.popularMovies() },
    { title: 'Serie popolari', loader: () => this.api.popularTv() },
    { title: 'Top rated', loader: () => this.topRated() },
    { title: 'Su Netflix', loader: () => this.api.discover({ type: 'movie', provider: PROVIDERS.netflix }) },
    { title: 'Su Prime Video', loader: () => this.api.discover({ type: 'movie', provider: PROVIDERS.primeVideo }) },
    { title: 'Su Disney+', loader: () => this.api.discover({ type: 'movie', provider: PROVIDERS.disneyPlus }) },
    { title: 'Su Apple TV+', loader: () => this.api.discover({ type: 'movie', provider: PROVIDERS.appleTvPlus }) },
  ];

  private async topRated(): Promise<PagedResult<TitleCard>> {
    const [movies, tv] = await Promise.all([this.api.topRatedMovies(), this.api.topRatedTv()]);
    const results = [...movies.results, ...tv.results]
      .sort((a, b) => b.voteAverage - a.voteAverage)
      .slice(0, 12);
    return { page: 1, totalPages: 1, totalResults: results.length, results };
  }
}