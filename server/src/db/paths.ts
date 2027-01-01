import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Absolute path to the `server/drizzle/` directory that contains the
 * generated SQL migration files.  Computed once relative to this file so it
 * survives moves as long as this file and the drizzle/ folder stay siblings
 * under `server/`.
 *
 * Layout:  server/src/db/paths.ts  →  ../../..  →  server/  →  drizzle/
 */
export const MIGRATIONS_DIR = resolve(fileURLToPath(import.meta.url), '../../..', 'drizzle');
