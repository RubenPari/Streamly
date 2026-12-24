import { Component, OnInit, input, signal } from '@angular/core';
import type { PagedResult, TitleCard } from '@streamly/api-types';
import { TitleCardComponent } from '../title-card/title-card';

/** Horizontal scrolling row with its own loading/error state and retry. */
@Component({
  selector: 'app-content-row',
  imports: [TitleCardComponent],
  templateUrl: './content-row.html',
})
export class ContentRow implements OnInit {
  readonly title = input.required<string>();
  readonly loader = input.required<() => Promise<PagedResult<TitleCard>>>();
  readonly limit = input(12);

  private readonly _items = signal<TitleCard[]>([]);
  private readonly _state = signal<'loading' | 'ready' | 'error'>('loading');

  protected readonly items = this._items.asReadonly();
  protected readonly state = this._state.asReadonly();
  protected readonly skeletons = Array.from({ length: 6 }, (_, i) => i);

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    this._state.set('loading');
    try {
      const result = await this.loader()();
      this._items.set(result.results.slice(0, this.limit()));
      this._state.set('ready');
    } catch {
      this._state.set('error');
    }
  }
}