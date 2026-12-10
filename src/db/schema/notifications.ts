import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';
import type { RegistrationInput } from '@/features/notifications/contract';

export const notificationSettings = pgTable('notification_settings', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  hideAmounts: boolean('hide_amounts').notNull().default(false),
});
export const notificationRegistrations = pgTable('notification_registrations', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  destinationDigest: text('destination_digest').notNull(),
  subscription: jsonb('subscription').$type<RegistrationInput>().notNull(),
  platform: text('platform').$type<'web' | 'expo'>().notNull(),
  active: boolean('active').notNull().default(true),
  revision: integer('revision').notNull().default(1),
  enabledAt: timestamp('enabled_at', { withTimezone: true }).notNull().defaultNow(),
  lastTestAt: timestamp('last_test_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex('notification_destination_unique').on(t.destinationDigest), index('notification_registration_owner_idx').on(t.userId)]);
