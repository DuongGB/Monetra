import { listCategories } from '@/features/categories/service';
import {
  ACCENT_LABELS,
  AUTOMATIC_WALLET_LABEL,
  THEME_LABELS,
  TRANSACTION_TYPE_LABELS,
} from '@/features/settings/preference-labels';
import { getUserPreferences } from '@/features/settings/service';
import { listTransactions } from '@/features/transactions/service';
import { listWalletOptions } from '@/features/wallets/service';
import type { WalletOptionDto } from '@/features/wallets/schema';
import { formatDateVi, formatYmVi, parseMonthRange } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import type { SessionUser } from '@/lib/session';
import type { AssistantReply } from './chat';
import type { AssistantIntent } from './schema';

export type AssistantViewer = Pick<SessionUser, 'id' | 'name'>;

const settingsSource = { label: 'Xem cài đặt', href: '/settings' };

function formatNames(names: string[]): string {
  const previewSize = 10;
  const preview = names.slice(0, previewSize).join(', ');
  return names.length > previewSize
    ? `${preview} (và ${names.length - previewSize} mục khác)`
    : preview;
}

export async function answerAccount(
  viewer: AssistantViewer,
  { topic, limit, month }: AssistantIntent,
  transactionWallet?: WalletOptionDto,
): Promise<AssistantReply | undefined> {
  switch (topic) {
    case 'profile':
      return {
        text: `Tên hiển thị của bạn trong Monetra là ${viewer.name}.`,
        containsWalletBalance: false,
        source: settingsSource,
      };
    case 'preferences': {
      const preferences = await getUserPreferences(viewer.id);
      const wallet = preferences.defaultWalletId
        ? (await listWalletOptions(viewer.id)).find(({ id }) => id === preferences.defaultWalletId)
        : undefined;
      return {
        text: [
          `Giao diện: ${THEME_LABELS[preferences.theme]}.`,
          `Màu nhấn: ${ACCENT_LABELS[preferences.accentColor]}.`,
          `Ví mặc định: ${wallet?.name ?? AUTOMATIC_WALLET_LABEL}.`,
          `Loại giao dịch mặc định: ${TRANSACTION_TYPE_LABELS[preferences.defaultTransactionType]}.`,
          `Ẩn số dư mặc định: ${preferences.hideBalancesByDefault ? 'Bật' : 'Tắt'}.`,
        ].join('\n'),
        containsWalletBalance: false,
        source: settingsSource,
      };
    }
    case 'wallets': {
      const wallets = await listWalletOptions(viewer.id);
      return {
        text: wallets.length
          ? `Bạn có ${wallets.length} ví đang dùng: ${formatNames(wallets.map(({ name }) => name))}.`
          : 'Bạn chưa có ví đang dùng.',
        containsWalletBalance: false,
        source: { label: 'Xem ví', href: '/wallets' },
      };
    }
    case 'categories': {
      const categories = await listCategories(viewer.id);
      const expenses = categories.filter(({ kind }) => kind === 'expense').map(({ name }) => name);
      const income = categories.filter(({ kind }) => kind === 'income').map(({ name }) => name);
      return {
        text: `Danh mục chi: ${formatNames(expenses) || 'Chưa có'}.\nNguồn thu: ${formatNames(income) || 'Chưa có'}.`,
        containsWalletBalance: false,
        source: { label: 'Xem danh mục', href: '/categories' },
      };
    }
    case 'recent_transactions': {
      const period = parseMonthRange(month ?? undefined);
      const filters = new URLSearchParams();
      if (period) filters.set('month', period.month);
      if (transactionWallet) filters.set('walletId', transactionWallet.id);
      const source = {
        label: 'Xem giao dịch',
        href: filters.size ? `/transactions?${filters}` : '/transactions',
      };
      const scope = [
        period ? `Tháng ${formatYmVi(period.month)}` : '',
        transactionWallet ? `Ví ${transactionWallet.name}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
      const { items } = await listTransactions(viewer.id, {
        limit: limit ?? 5,
        ...(period ? { start: period.start, end: period.end } : {}),
        ...(transactionWallet ? { walletId: transactionWallet.id } : {}),
      });
      if (!items.length) {
        return {
          text: scope
            ? `${scope}\nKhông có giao dịch phù hợp.`
            : 'Bạn chưa ghi nhận giao dịch nào.',
          containsWalletBalance: false,
          source,
        };
      }
      const lines = items.map((item) => {
        const description =
          item.type === 'transfer'
            ? [item.walletName, item.toWalletName].filter(Boolean).join(' → ')
            : [item.categoryName, item.walletName].filter(Boolean).join(' · ');
        return `${formatDateVi(item.occurredAt)} · ${TRANSACTION_TYPE_LABELS[item.type]} · ${description} · ${formatVnd(item.amount)}`;
      });
      return {
        text: [...(scope ? [scope] : []), `${items.length} giao dịch gần nhất:`, ...lines].join(
          '\n',
        ),
        containsWalletBalance: false,
        source,
      };
    }
  }
}
