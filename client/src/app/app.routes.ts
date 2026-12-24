import { Routes } from '@angular/router';
import { Esplora } from './pages/esplora/esplora';
import { Home } from './pages/home/home';
import { SearchResults } from './pages/search-results/search-results';
import { Watchlist } from './pages/watchlist/watchlist';

export const routes: Routes = [
  { path: '', component: Home, title: 'Streamly — Scopri cosa guardare' },
  { path: 'esplora', component: Esplora, title: 'Esplora — Streamly' },
  { path: 'search', component: SearchResults, title: 'Ricerca — Streamly' },
  { path: 'watchlist', component: Watchlist, title: 'Watchlist — Streamly' },
  { path: '**', redirectTo: '' },
];