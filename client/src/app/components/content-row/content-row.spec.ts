import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { PagedResult, TitleCard } from '@streamly/api-types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentRow } from './content-row';

const card: TitleCard = {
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

const paged: PagedResult<TitleCard> = { page: 1, totalPages: 1, totalResults: 1, results: [card] };

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

async function setup(loader: () => Promise<PagedResult<TitleCard>>) {
  const fixture = TestBed.createComponent(ContentRow);
  fixture.componentRef.setInput('title', 'Trending oggi');
  fixture.componentRef.setInput('loader', loader);
  fixture.detectChanges();
  return fixture;
}

describe('ContentRow', () => {
  beforeEach(async () => {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [ContentRow],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('shows skeletons while loading, then cards', async () => {
    const fixture = await setup(() => Promise.resolve(paged));
    expect(fixture.nativeElement.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
    await flush();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('app-title-card').length).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Trending oggi');
  });

  it('shows an error state with a working retry', async () => {
    const loader = vi
      .fn<() => Promise<PagedResult<TitleCard>>>()
      .mockRejectedValueOnce(new Error('cold'))
      .mockResolvedValue(paged);
    const fixture = await setup(loader);
    await flush();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Impossibile caricare');

    const retry = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    retry.click();
    await flush();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('app-title-card').length).toBe(1);
    expect(loader).toHaveBeenCalledTimes(2);
  });
});