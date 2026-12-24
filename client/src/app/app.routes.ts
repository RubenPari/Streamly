import { Routes } from '@angular/router';
import { Esplora } from './pages/esplora/esplora';
import { Home } from './pages/home/home';
import { SearchResults } from './pages/search-results/search-results';
import { TitleDetailPage } from './pages/title-detail/title-detail';
import { Watchlist } from './pages/watchlist/watchlist';

export const routes: Routes = [
  { path: '', component: Home, title: 'Streamly — Scopri cosa guardare' },
  { path: 'esplora', component: Esplora, title: 'Esplora — Streamly' },
  { path: 'search', component: SearchResults, title: 'Ricerca — Streamly' },
  {
    path: 'movie/:id',
    component: TitleDetailPage,
    title: 'Scheda — Streamly',
    data: { mediaType: 'movie' },
  },
  {
    path: 'tv/:id',
    component: TitleDetailPage,
    title: 'Scheda — Streamly',
    data: { mediaType: 'tv' },
  },
  { path: 'watchlist', component: Watchlist, title: 'Watchlist — Streamly' },
  { path: '**', redirectTo: '' },
];