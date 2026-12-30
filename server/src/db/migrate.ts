/**
 * Applies all pending Drizzle migrations to the database given by DATABASE_URL.
 * Run with: bun src/db/migrate.ts
 * On Render the startCommand runs this before `bun start`; a migration failure
 * exits non-zero and aborts the deploy.
 */
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const url = process.env['DATABASE_URL'];
if (!url) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}

// Max 1 connection: migrations must run sequentially and the connection is
// closed immediately after, so there is no pool to drain.
const sql = postgres(url, { max: 1 });
const db = drizzle(sql);

const migrationsFolder = resolve(fileURLToPath(import.meta.url), '../../..', 'drizzle');

await migrate(db, { migrationsFolder });
await sql.end();

console.log('Migrations applied successfully');
