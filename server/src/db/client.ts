import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

/**
 * Creates a Drizzle client connected to the given Postgres URL.
 * Pass `max: 1` for test connections that need a single session
 * (e.g. for SET LOCAL statements inside a test transaction).
 */
export function createDb(url: string, options: { max?: number } = {}) {
  const sql = postgres(url, { max: options.max ?? 10 });
  return drizzle(sql, { schema });
}

export type Db = ReturnType<typeof createDb>;
