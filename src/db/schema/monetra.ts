import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { user } from './auth';

export const walletTypeEnum = pgEnum('wallet_type', [
  'cash',
  'bank',
  'ewallet',
  'credit_card',
]);

export const categoryKindEnum = pgEnum('category_kind', ['expense', 'income']);

export const transactionTypeEnum = pgEnum('transaction_type', [
  'expense',
  'income',
  'transfer',
]);

export const wallets = pgTable(
  'wallets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 50 }).notNull(),
    type: walletTypeEnum('type').notNull(),
    openingBalance: bigint('opening_balance', { mode: 'number' }).notNull().default(0),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('wallets_user_name_active_idx')
      .on(table.userId, table.name)
      .where(sql`${table.archivedAt} IS NULL`),
    index('wallets_user_id_idx').on(table.userId),
  ],
);

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 50 }).notNull(),
    kind: categoryKindEnum('kind').notNull(),
    icon: varchar('icon', { length: 50 }).notNull(),
    color: varchar('color', { length: 7 }).notNull(),
    quickNotes: jsonb('quick_notes').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('categories_user_kind_name_active_idx')
      .on(table.userId, table.kind, table.name)
      .where(sql`${table.archivedAt} IS NULL`),
    index('categories_user_id_idx').on(table.userId),
  ],
);

export const transactions = pgTable(
  'transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    type: transactionTypeEnum('type').notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    walletId: uuid('wallet_id')
      .notNull()
      .references(() => wallets.id, { onDelete: 'restrict' }),
    toWalletId: uuid('to_wallet_id').references(() => wallets.id, {
      onDelete: 'restrict',
    }),
    categoryId: uuid('category_id').references(() => categories.id, {
      onDelete: 'restrict',
    }),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
    note: varchar('note', { length: 255 }),
    revision: integer('revision').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check('transactions_amount_range_chk', sql`${table.amount} > 0 AND ${table.amount} <= 999999999999`),
    check(
      'transactions_type_shape_chk',
      sql`(
        (${table.type} = 'transfer' AND ${table.toWalletId} IS NOT NULL AND ${table.categoryId} IS NULL AND ${table.toWalletId} <> ${table.walletId})
        OR
        (${table.type} IN ('expense', 'income') AND ${table.categoryId} IS NOT NULL AND ${table.toWalletId} IS NULL)
      )`,
    ),
    index('transactions_user_occurred_idx').on(
      table.userId,
      table.occurredAt.desc(),
      table.id.desc(),
    ),
    index('transactions_user_created_idx').on(table.userId, table.createdAt.desc()),
    index('transactions_user_category_occurred_idx').on(
      table.userId,
      table.categoryId,
      table.occurredAt,
    ),
    index('transactions_wallet_idx').on(table.walletId),
    index('transactions_to_wallet_idx').on(table.toWalletId),
  ],
);

export const mobileTransactionCreates = pgTable(
  'mobile_transaction_creates',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    key: uuid('key').notNull(),
    fingerprint: text('fingerprint').notNull(),
    // A retry must keep its original result after the transaction is deleted.
    transactionId: uuid('transaction_id').notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.key] })],
);

export const themePreferenceEnum = pgEnum('theme_preference', ['light', 'dark', 'system']);

export const accentColorEnum = pgEnum('accent_color', [
  'emerald',
  'blue',
  'violet',
  'amber',
  'rose',
]);

export const defaultTransactionTypeEnum = pgEnum('default_transaction_type', [
  'expense',
  'income',
]);

export const userPreferences = pgTable(
  'user_preferences',
  {
    userId: text('user_id')
      .primaryKey()
      .references(() => user.id, { onDelete: 'cascade' }),
    theme: themePreferenceEnum('theme').notNull().default('system'),
    accentColor: accentColorEnum('accent_color').notNull().default('emerald'),
    hideBalancesByDefault: boolean('hide_balances_by_default').notNull().default(false),
    defaultWalletId: uuid('default_wallet_id').references(() => wallets.id, {
      onDelete: 'set null',
    }),
    defaultTransactionType: defaultTransactionTypeEnum('default_transaction_type')
      .notNull()
      .default('expense'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('user_preferences_default_wallet_idx').on(table.defaultWalletId)],
);
