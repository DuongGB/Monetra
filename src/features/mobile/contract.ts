export type TransactionType = 'expense' | 'income' | 'transfer';

export type TransactionInput = {
  amount: number;
  walletId: string;
  occurredAt: string;
  note: string | null;
} & ({ type: 'expense' | 'income'; categoryId: string } | { type: 'transfer'; toWalletId: string });

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  walletId: string;
  walletName: string;
  toWalletId: string | null;
  toWalletName: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  occurredAt: string;
  note: string | null;
}

export interface TransactionDetail extends Transaction {
  revision: number;
}

export interface TransactionPage {
  items: Transaction[];
  nextCursor: string | null;
}

export interface Wallet {
  id: string;
  name: string;
  type: 'cash' | 'bank' | 'ewallet' | 'credit_card';
  balance: number;
  archivedAt: string | null;
}

export interface Category {
  id: string;
  name: string;
  kind: 'expense' | 'income';
  color: string;
  archivedAt: string | null;
}

export interface Overview {
  totalBalance: number;
  wallets: Wallet[];
  categories: Category[];
  recent: Transaction[];
  preferences: {
    theme: 'light' | 'dark' | 'system';
    accentColor: 'emerald' | 'blue' | 'violet' | 'amber' | 'rose';
    hideBalancesByDefault: boolean;
    defaultWalletId: string | null;
    defaultTransactionType: 'expense' | 'income';
  };
  lastUsedWalletId: string | null;
  lastUsedCategoryIds: {
    expense: string | null;
    income: string | null;
  };
}
