import { InjectionToken } from '@angular/core';
import { environment } from '../../environments/environment';

export const API_URL = new InjectionToken<string>('Streamly API origin', {
  providedIn: 'root',
  factory: () => environment.apiUrl,
});