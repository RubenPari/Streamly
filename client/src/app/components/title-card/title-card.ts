import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { TitleCard } from '@streamly/api-types';
import { posterUrl } from '../../core/images';
import { Library } from '../../core/library';

/**
 * Poster card used across home, search, explore and watchlist.
 * `manageable` adds watched/remove actions (watchlist page).
 */
@Component({
  selector: 'app-title-card',
  imports: [RouterLink],
  templateUrl: './title-card.html',
})
export class TitleCardComponent {
  readonly card = input.required<TitleCard>();
  readonly manageable = input(false);

  private readonly library = inject(Library);

  protected readonly poster = computed(() => posterUrl(this.card().posterPath));
  protected readonly detailLink = computed(() => `/${this.card().type}/${this.card().id}`);
  protected readonly saved = computed(() => this.library.isSaved(this.card().id, this.card().type));
  protected readonly watched = computed(() => this.library.isWatched(this.card().id, this.card().type));

  protected toggleSave(): void {
    const c = this.card();
    if (this.library.isSaved(c.id, c.type)) {
      this.library.remove(c.id, c.type);
    } else {
      this.library.add(c);
    }
  }

  protected toggleWatched(): void {
    const c = this.card();
    this.library.toggleWatched(c.id, c.type);
  }

  protected remove(): void {
    const c = this.card();
    this.library.remove(c.id, c.type);
  }
}