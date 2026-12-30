/**
 * Helpers for server tests that need a real Postgres database.
 *
 * Usage:
 *   import { getTestDb, truncateAll } from './db/test-helpers';
 *   const db = await getTestDb();
 *   afterEach(truncateAll);
 *
 * TEST_DATABASE_URL must be set (see server/.env.example).
 * In CI the GitHub Actions Postgres service is used automatically.
 * Locally: start Postgres with `docker compose up -d` from the repo root.
 */
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as schema from './schema';

let sql: ReturnType<typeof postgres> | null = null;
let db: ReturnType<typeof drizzle<typeof schema>> | null = null;
let migrated = false;

function getUrl(): string {
  const url = process.env['TEST_DATABASE_URL'];
  if (!url) {
    throw new Error(
      'TEST_DATABASE_URL is not set. ' +
        'Start a local Postgres instance (see docker-compose.yml) and set TEST_DATABASE_URL in server/.env.',
    );
  }
  return url;
}

function ensurePool() {
  if (!sql || !db) {
    sql = postgres(getUrl(), { max: 5 });
    db = drizzle(sql, { schema });
  }
  return { sql: sql!, db: db! };
}

const migrationsFolder = resolve(fileURLToPath(import.meta.url), '../../../..', 'drizzle');

/**
 * Returns the shared test Drizzle client, running migrations on first call.
 * Call this in a `beforeAll` or at the top level of a test file.
 */
export async function getTestDb() {
  const { db } = ensurePool();
  if (!migrated) {
    await migrate(db, { migrationsFolder });
    migrated = true;
  }
  return db;
}

/**
 * Truncates all application tables in dependency order.
 * Call in `afterEach` to isolate tests from each other.
 */
export async function truncateAll() {
  const { sql } = ensurePool();
  await sql`TRUNCATE TABLE sessions, library_entries, users RESTART IDENTITY CASCADE`;
}

/**
 * Ends the shared connection pool. Call in `afterAll` for the test suite
 * that owns the pool, or let the process exit naturally.
 */
export async function closeTestDb() {
  if (sql) {
    await sql.end();
    sql = null;
    db = null;
    migrated = false;
  }
}
