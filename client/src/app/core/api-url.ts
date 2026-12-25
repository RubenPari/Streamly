import { DOCUMENT, InjectionToken, inject } from '@angular/core';
import { environment } from '../../environments/environment';

/**
 * An empty configured URL means "same origin": the static site (or the dev
 * server proxy) forwards `/api/*` to the API, so session cookies stay
 * first-party. Eden treaty turns `''` into `https://`, hence the explicit origin.
 */
export function resolveApiUrl(configured: string, pageOrigin: string): string {
  return configured || pageOrigin;
}

export const API_URL = new InjectionToken<string>('Streamly API origin', {
  providedIn: 'root',
  factory: () => resolveApiUrl(environment.apiUrl, inject(DOCUMENT).location.origin),
});
