import { Routes } from '@angular/router';
import { Home } from './pages/home/home';
import { Placeholder } from './pages/placeholder/placeholder';
import { Watchlist } from './pages/watchlist/watchlist';

export const routes: Routes = [
  { path: '', component: Home, title: 'Streamly — Scopri cosa guardare' },
  {
    path: 'esplora',
    component: Placeholder,
    title: 'Esplora — Streamly',
    data: { heading: 'Esplora' },
  },
  { path: 'watchlist', component: Watchlist, title: 'Watchlist — Streamly' },
  { path: '**', redirectTo: '' },
];