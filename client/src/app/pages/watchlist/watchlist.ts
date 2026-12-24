import { Component, computed, inject, signal } from '@angular/core';
import { TitleCardComponent } from '../../components/title-card/title-card';
import { Library } from '../../core/library';

@Component({
  selector: 'app-watchlist',
  imports: [TitleCardComponent],
  templateUrl: './watchlist.html',
})
export class Watchlist {
  private readonly library = inject(Library);

  protected readonly tab = signal<'toWatch' | 'watched'>('toWatch');
  protected readonly toWatch = this.library.toWatch;
  protected readonly watched = this.library.watched;
  protected readonly items = computed(() =>
    this.tab() === 'toWatch' ? this.toWatch() : this.watched(),
  );
}