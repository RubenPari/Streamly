import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { DomSanitizer, Title, type SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { MediaType, TitleDetail } from '@streamly/api-types';
import { TitleCardComponent } from '../../components/title-card/title-card';
import { ApiClient, ApiError } from '../../core/api';
import { backdropUrl, posterUrl, profileUrl, providerLogoUrl } from '../../core/images';
import { Library } from '../../core/library';

/**
 * Shared detail page for /movie/:id and /tv/:id. Route params and data are
 * bound to `id` and `mediaType` by withComponentInputBinding.
 */
@Component({
  selector: 'app-title-detail',
  imports: [TitleCardComponent, RouterLink],
  templateUrl: './title-detail.html',
})
export class TitleDetailPage {
  readonly id = input.required<string>();
  readonly mediaType = input.required<MediaType>();

  private readonly api = inject(ApiClient);
  private readonly library = inject(Library);
  private readonly titleService = inject(Title);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly state = signal<'loading' | 'ready' | 'error' | 'notfound'>('loading');
  protected readonly detail = signal<TitleDetail | null>(null);

  protected readonly posterUrl = posterUrl;
  protected readonly profileUrl = profileUrl;
  protected readonly providerLogoUrl = providerLogoUrl;
  protected readonly backdrop = computed(() => backdropUrl(this.detail()?.backdropPath ?? null));

  // Only well-formed YouTube video IDs are embedded (resource URL requires an explicit trust decision).
  protected readonly trailerSrc = computed<SafeResourceUrl | null>(() => {
    const key = this.detail()?.trailerKey;
    if (!key || !/^[A-Za-z0-9_-]{6,32}$/.test(key)) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://www.youtube-nocookie.com/embed/${key}`,
    );
  });

  protected readonly saved = computed(() => {
    const d = this.detail();
    return d ? this.library.isSaved(d.id, d.type) : false;
  });
  protected readonly watched = computed(() => {
    const d = this.detail();
    return d ? this.library.isWatched(d.id, d.type) : false;
  });
  protected readonly hasProviders = computed(() => {
    const p = this.detail()?.providers;
    return !!p && (p.flatrate.length > 0 || p.rent.length > 0 || p.buy.length > 0);
  });

  private requestId = 0;

  constructor() {
    effect(() => {
      const id = Number(this.id());
      const type = this.mediaType();
      if (!Number.isInteger(id) || id <= 0) {
        this.state.set('notfound');
        this.detail.set(null);
        return;
      }
      void this.load(type, id);
    });
  }

  protected retry(): void {
    void this.load(this.mediaType(), Number(this.id()));
  }

  protected toggleSaved(): void {
    const d = this.detail();
    if (!d) return;
    if (this.library.isSaved(d.id, d.type)) {
      this.library.remove(d.id, d.type);
    } else {
      this.library.add(this.cardOf(d));
    }
  }

  protected toggleWatched(): void {
    const d = this.detail();
    if (!d) return;
    if (!this.library.isSaved(d.id, d.type)) this.library.add(this.cardOf(d));
    this.library.toggleWatched(d.id, d.type);
  }

  protected formatRuntime(minutes: number): string {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return `${m}min`;
    return m === 0 ? `${h}h` : `${h}h ${m}min`;
  }

  private cardOf(d: TitleDetail) {
    return {
      id: d.id,
      type: d.type,
      title: d.title,
      year: d.year,
      posterPath: d.posterPath,
      backdropPath: d.backdropPath,
      voteAverage: d.voteAverage,
      voteCount: d.voteCount,
      overview: d.overview,
    };
  }

  private async load(type: MediaType, id: number): Promise<void> {
    const token = ++this.requestId;
    this.state.set('loading');
    this.detail.set(null);
    try {
      const detail = type === 'movie' ? await this.api.movie(id) : await this.api.tv(id);
      if (token !== this.requestId) return;
      this.detail.set(detail);
      this.state.set('ready');
      this.titleService.setTitle(`${detail.title}${detail.year ? ` (${detail.year})` : ''} — Streamly`);
    } catch (error) {
      if (token !== this.requestId) return;
      this.state.set(error instanceof ApiError && error.status === 404 ? 'notfound' : 'error');
    }
  }
}