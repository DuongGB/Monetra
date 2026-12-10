import { reportFilterSchema, type ReportFilter } from '@/features/reports/schema';
import { getReportData } from '@/features/reports/service';
import { listWalletOptions, listWallets } from '@/features/wallets/service';
import type { WalletOptionDto } from '@/features/wallets/schema';
import { formatDateVi, formatDateYmd } from '@/lib/date';
import { formatVnd } from '@/lib/money';
import { answerAccount, type AssistantViewer } from './account';
import { STARTER_QUESTIONS, type AssistantReply, type StarterQuestionId } from './chat';
import { classifyQuestion } from './classifier';
import { GUIDE_ANSWERS } from './guide';
import { foldVietnamese, matchCommonQuestion, requiresVerifiedAnswer } from './questions';
import { assistantIntentSchema, type AssistantIntent, type AssistantRequest } from './schema';

const starterIntents: Record<StarterQuestionId, AssistantIntent> = {
  'add-transaction': { kind: 'guide', topic: 'quick-transaction' },
  'wallet-balance': { kind: 'balance' },
  'monthly-spending': { kind: 'report', metric: 'expense', preset: 'this_month' },
};

const unsupported = 'Mình chưa có thông tin để xác nhận câu trả lời này.';

const capabilities =
  'Mình có thể hướng dẫn dùng Monetra, tra cứu thông tin được phép trong tài khoản của bạn và trả lời các câu hỏi thường ngày.';
const conversationReplies: Record<string, string> = {
  identity: `Mình là trợ lý của Monetra. ${capabilities}`,
  capabilities,
  greeting: `Chào bạn! ${capabilities}`,
  thanks: 'Không có gì! Bạn cứ hỏi thêm nếu cần nhé.',
};

function notice(text: string): AssistantReply {
  return { text, containsWalletBalance: false };
}

function findWallet(wallets: WalletOptionDto[], name: string): WalletOptionDto[] {
  const explicit = wallets.filter(
    (wallet) => wallet.name.normalize('NFC') === name.normalize('NFC'),
  );
  if (explicit.length) return explicit;
  return wallets.filter((wallet) => foldVietnamese(wallet.name) === foldVietnamese(name));
}

async function answerReport(
  userId: string,
  intent: AssistantIntent,
  wallet?: WalletOptionDto,
): Promise<AssistantReply> {
  if (!intent.preset || !intent.metric) {
    return notice('Bạn muốn xem số liệu nào và trong kỳ nào? Ví dụ: tổng chi tháng trước.');
  }

  const preset = intent.preset === 'today' ? 'custom' : intent.preset;
  const filter: ReportFilter = {
    preset,
    ...(wallet ? { walletId: wallet.id } : {}),
  };
  if (intent.preset === 'today') {
    const today = formatDateYmd(new Date());
    filter.from = today;
    filter.to = today;
  } else if (intent.preset === 'custom') {
    if (!intent.from || !intent.to) {
      return notice('Bạn cho mình ngày bắt đầu và ngày kết thúc của kỳ báo cáo nhé.');
    }
    filter.from = intent.from;
    filter.to = intent.to;
  }
  if (!reportFilterSchema.safeParse(filter).success) {
    return notice('Bạn kiểm tra lại ngày bắt đầu và ngày kết thúc của kỳ báo cáo nhé.');
  }

  const report = await getReportData(userId, filter);
  const { income, expense, net } = report.summary;
  const largestCategory = report.topCategories[0];
  const lines = {
    income: `Tổng thu: ${formatVnd(income)}.`,
    expense: `Tổng chi: ${formatVnd(expense)}.`,
    net: `Chênh lệch thu chi: ${formatVnd(net)}.`,
    summary: `Tổng thu: ${formatVnd(income)}.\nTổng chi: ${formatVnd(expense)}.\nChênh lệch: ${formatVnd(net)}.`,
    top_category: largestCategory
      ? `Danh mục chi nhiều nhất: ${largestCategory.name} · ${formatVnd(largestCategory.amount)}.`
      : 'Kỳ này chưa ghi nhận chi tiêu.',
  };
  const firstDay = formatDateVi(report.start);
  const lastDay = formatDateVi(new Date(report.end.getTime() - 1));
  const range = firstDay === lastDay ? firstDay : `${firstDay} – ${lastDay}`;
  const query = new URLSearchParams({ preset });
  if (filter.from && filter.to) {
    query.set('from', filter.from);
    query.set('to', filter.to);
  }
  if (wallet) query.set('walletId', wallet.id);

  return {
    text: `${range} · ${wallet ? `Ví ${wallet.name}` : 'Tất cả ví'}\n${lines[intent.metric]}`,
    containsWalletBalance: false,
    source: { label: 'Xem báo cáo', href: `/reports?${query}` },
  };
}

export async function answerAssistant(
  viewer: AssistantViewer,
  input: AssistantRequest,
  classify: (input: AssistantRequest) => Promise<unknown> = classifyQuestion,
): Promise<AssistantReply> {
  const starter = STARTER_QUESTIONS.find(({ question }) => question === input.question);
  const known = starter ? starterIntents[starter.id] : matchCommonQuestion(input.question);
  const parsed = assistantIntentSchema.safeParse(known ?? (await classify(input)));
  if (!parsed.success) return notice(unsupported);
  const intent = parsed.data;

  if (intent.kind === 'unsupported') return notice(unsupported);
  if (intent.kind === 'restricted') {
    return notice(
      'Mình chỉ có thể tra cứu thông tin được phép trong tài khoản của bạn. Thông tin bảo mật và đăng nhập được giữ riêng.',
    );
  }
  if (intent.kind === 'conversation') {
    return notice(conversationReplies[intent.topic ?? ''] ?? unsupported);
  }
  if (intent.kind === 'general') {
    if (
      requiresVerifiedAnswer(input.question, input.previousQuestions) ||
      (intent.answer && requiresVerifiedAnswer(intent.answer))
    ) {
      return notice(unsupported);
    }
    return notice(intent.answer ?? unsupported);
  }
  if (intent.kind === 'clarify') {
    return notice(
      'Bạn muốn biết thông tin nào về Monetra hoặc tài khoản của mình? Ví dụ: tên hiển thị, ví đang dùng, giao dịch mới nhất hoặc tổng chi tháng trước.',
    );
  }
  if (intent.kind === 'guide') {
    const ids = [...new Set(intent.topics ?? [intent.topic])];
    const topics = ids.flatMap((id) => GUIDE_ANSWERS.filter((topic) => topic.id === id));
    const [first] = topics;
    if (!first || topics.length !== ids.length) return notice(unsupported);
    return {
      text: topics.map(({ text }) => text).join('\n\n'),
      containsWalletBalance: false,
      source: { label: 'Xem hướng dẫn', href: `/guide#${first.id}` },
    };
  }
  if (input.balancesHidden && intent.kind === 'balance') {
    return notice('Chế độ ẩn số dư ví đang bật.');
  }
  const userId = viewer.id;
  const wallets = intent.kind === 'balance' ? await listWallets(userId) : [];
  let wallet: WalletOptionDto | undefined;
  if (intent.wallet) {
    const options =
      intent.kind === 'balance'
        ? wallets
        : intent.kind === 'account'
          ? await listWalletOptions(userId, true)
          : await listWalletOptions(userId);
    const matches = findWallet(options, intent.wallet);
    if (matches.length > 1)
      return notice('Có nhiều ví tên tương tự. Bạn nhập tên chính xác của ví nhé.');
    if (!matches.length)
      return notice('Mình chưa tìm thấy ví có tên đó. Bạn kiểm tra lại tên ví nhé.');
    [wallet] = matches;
  }
  if (intent.kind === 'account')
    return (await answerAccount(viewer, intent, wallet)) ?? notice(unsupported);
  if (intent.kind === 'report') return answerReport(userId, intent, wallet);

  if (!wallets.length) {
    return {
      ...notice('Bạn chưa có ví đang dùng.'),
      source: { label: 'Xem ví', href: '/wallets' },
    };
  }
  const total = wallets
    .filter(({ id }) => !wallet || id === wallet.id)
    .reduce((sum, { balance }) => sum + balance, 0);
  const scope = wallet
    ? `Số dư ví ${wallet.name}`
    : `Tổng số dư của ${wallets.length} ví đang dùng`;
  return {
    text: `${scope}: ${formatVnd(total)}.`,
    containsWalletBalance: true,
    source: { label: 'Xem ví', href: '/wallets' },
  };
}
