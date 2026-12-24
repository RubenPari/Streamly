import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SearchBox } from './components/search-box/search-box';
import { ApiClient } from './core/api';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SearchBox],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly api = inject(ApiClient);

  protected readonly waking = this.api.waking;
}