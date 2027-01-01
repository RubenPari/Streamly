import {
  boolean,
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { TitleCard } from '../tmdb/types';

/** Discriminates the two entry kinds the library tracks. */
export type EntryType = 'movie' | 'tv';

export const users = pgTable('users', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  // Stored lowercased; callers must lowercase before insert.
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  recoveryCodeHash: text('recovery_code_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('sessions_user_id_idx').on(t.userId)],
);

export const libraryEntries = pgTable(
  'library_entries',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tmdbId: text('tmdb_id').notNull(),
    type: text('type').notNull().$type<EntryType>(),
    card: jsonb('card').notNull().$type<TitleCard>(),
    addedAt: timestamp('added_at', { withTimezone: true }).notNull().defaultNow(),
    watched: boolean('watched').notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.userId, t.tmdbId, t.type] })],
);
