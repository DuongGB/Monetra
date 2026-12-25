import { bigint, boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';
import type { RegistrationInput } from '@/features/notifications/contract';

export const notificationSettings = pgTable('notification_settings', {
  userId: text('user_id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  hideAmounts: boolean('hide_amounts').notNull().default(false),
  notificationTime: text('notification_time').notNull().default('00:00'),
  nextNotificationAt: timestamp('next_notification_at', { withTimezone: true }),
}, t => [index('notification_settings_due').on(t.nextNotificationAt)]);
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

export const notificationRuns = pgTable('notification_runs', {
  day: text('day').primaryKey(), cursor: uuid('cursor'), complete: boolean('complete').notNull().default(false),
});
export const notificationOccurrences = pgTable('notification_occurrences', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  day: text('day').notNull(),
  scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  cursor: uuid('cursor'),
  complete: boolean('complete').notNull().default(false),
}, t => [uniqueIndex('notification_occurrence_owner_day').on(t.userId, t.day), index('notification_occurrence_due').on(t.complete, t.scheduledAt)]);
export const notificationSnapshots = pgTable('notification_snapshots', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  day: text('day').notNull(), cutoff: timestamp('cutoff', { withTimezone: true }).notNull(),
  version: integer('version').notNull().default(2),
  income: bigint('income', { mode: 'number' }).notNull(), expense: bigint('expense', { mode: 'number' }).notNull(),
  previousIncome: bigint('previous_income', { mode: 'number' }).notNull(), previousExpense: bigint('previous_expense', { mode: 'number' }).notNull(),
}, t => [uniqueIndex('notification_snapshot_owner_day_version').on(t.userId, t.day, t.version)]);
export const notificationDeliveries = pgTable('notification_deliveries', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  registrationId: uuid('registration_id').notNull().references(() => notificationRegistrations.id, { onDelete: 'cascade' }),
  snapshotId: uuid('snapshot_id').notNull().references(() => notificationSnapshots.id, { onDelete: 'cascade' }),
  day: text('day').notNull(), registrationRevision: integer('registration_revision').notNull(),
  scheduledAt: timestamp('scheduled_at', { withTimezone: true }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  status: text('status').$type<'pending' | 'submitting' | 'accepted' | 'retryable' | 'failed' | 'invalid' | 'unknown'>().notNull().default('pending'),
  attemptId: uuid('attempt_id'), attempts: integer('attempts').notNull().default(0),
  nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }).notNull(),
  submittedAt: timestamp('submitted_at', { withTimezone: true }),
  receiptId: text('receipt_id'), receiptCheckedAt: timestamp('receipt_checked_at', { withTimezone: true }),
}, t => [uniqueIndex('notification_delivery_registration_day').on(t.registrationId, t.day), index('notification_delivery_due').on(t.status, t.nextAttemptAt, t.expiresAt)]);

export const inAppNotifications = pgTable('in_app_notifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  kind: text('kind').$type<'daily-summary'>().notNull().default('daily-summary'),
  day: text('day').notNull(),
  snapshotId: uuid('snapshot_id').notNull().references(() => notificationSnapshots.id, { onDelete: 'cascade' }),
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, t => [
  uniqueIndex('in_app_notification_owner_kind_day').on(t.userId, t.kind, t.day),
  index('in_app_notification_owner_created').on(t.userId, t.createdAt),
  index('in_app_notification_created_at').on(t.createdAt),
]);
