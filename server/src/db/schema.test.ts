/**
 * Integration tests for the database schema and migration.
 * Requires TEST_DATABASE_URL to be set (see server/.env.example).
 * These tests are skipped when TEST_DATABASE_URL is absent (no local Postgres).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'bun:test';
import type { TitleCard } from '../tmdb/types';
import { closeTestDb, getTestDb, truncateAll } from './test-helpers';

const skip = !process.env['TEST_DATABASE_URL'];

/** Minimal valid TitleCard for test inserts. */
const stubCard: TitleCard = {
  id: 550,
  type: 'movie',
  title: 'Fight Club',
  year: '1999',
  posterPath: null,
  backdropPath: null,
  voteAverage: 8.4,
  voteCount: 28000,
  overview: '',
};

describe.if(!skip)('DB schema + migrations', () => {
  beforeAll(async () => {
    await getTestDb();
  });

  afterAll(async () => {
    await closeTestDb();
  });

  afterEach(async () => {
    await truncateAll();
  });

  it('applies migrations to an empty DB and is idempotent (run twice)', async () => {
    // Migrations already run in beforeAll via getTestDb().
    // Running again must not throw (drizzle migrator is idempotent).
    const db = await getTestDb();
    expect(db).toBeDefined();
  });

  it('inserts and retrieves a user', async () => {
    const db = await getTestDb();
    const { users } = await import('./schema');

    await db.insert(users).values({
      username: 'alice',
      passwordHash: 'hash_placeholder',
      recoveryCodeHash: 'recovery_placeholder',
    });

    const rows = await db.select().from(users);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.username).toBe('alice');
  });

  it('cascades delete from users to sessions and library_entries', async () => {
    const db = await getTestDb();
    const { users, sessions, libraryEntries } = await import('./schema');

    const [user] = await db
      .insert(users)
      .values({ username: 'bob', passwordHash: 'h', recoveryCodeHash: 'r' })
      .returning();

    await db.insert(sessions).values({
      userId: user!.id,
      tokenHash: 'tok_abc',
      expiresAt: new Date(Date.now() + 3_600_000),
    });

    await db.insert(libraryEntries).values({
      userId: user!.id,
      tmdbId: '550',
      type: 'movie',
      card: stubCard,
    });

    const { eq } = await import('drizzle-orm');
    await db.delete(users).where(eq(users.id, user!.id));

    const sess = await db.select().from(sessions);
    const lib = await db.select().from(libraryEntries);
    expect(sess).toHaveLength(0);
    expect(lib).toHaveLength(0);
  });

  it('enforces the library_entries composite primary key', async () => {
    const db = await getTestDb();
    const { users, libraryEntries } = await import('./schema');

    const [user] = await db
      .insert(users)
      .values({ username: 'carol', passwordHash: 'h', recoveryCodeHash: 'r' })
      .returning();

    await db.insert(libraryEntries).values({
      userId: user!.id,
      tmdbId: '1',
      type: 'movie',
      card: stubCard,
    });

    await expect(
      db.insert(libraryEntries).values({
        userId: user!.id,
        tmdbId: '1',
        type: 'movie',
        card: stubCard,
      }).execute(),
    ).rejects.toThrow();
  });
});
