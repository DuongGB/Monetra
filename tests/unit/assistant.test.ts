import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/assistant/route';
import { classifyQuestion } from '@/features/assistant/classifier';
import { answerAssistant } from '@/features/assistant/service';
import { listCategories } from '@/features/categories/service';
import { getReportData } from '@/features/reports/service';
import { getUserPreferences } from '@/features/settings/service';
import { listTransactions } from '@/features/transactions/service';
import { listWalletOptions, listWallets } from '@/features/wallets/service';
import { formatVnd } from '@/lib/money';
import { getSessionUser } from '@/lib/session';

vi.mock('@/features/reports/service', () => ({ getReportData: vi.fn() }));
vi.mock('@/features/wallets/service', () => ({ listWallets: vi.fn(), listWalletOptions: vi.fn() }));
vi.mock('@/features/categories/service', () => ({ listCategories: vi.fn() }));
vi.mock('@/features/settings/service', () => ({ getUserPreferences: vi.fn() }));
vi.mock('@/features/transactions/service', () => ({ listTransactions: vi.fn() }));
vi.mock('@/lib/session', () => ({ getSessionUser: vi.fn() }));

const viewer = { id: 'user-1', name: 'Mai Nguyễn', email: 'login@example.com' };

const wallet = (name: string, balance: number, id = name) => ({
  id,
  name,
  balance,
  type: 'cash' as const,
  openingBalance: 0,
  archivedAt: null,
});

describe('verified assistant', () => {
  beforeEach(() => vi.resetAllMocks());

  it.each(['ban la ai', 'Bạn là ai?', 'Who are you?'])(
    'answers identity question %s locally',
    async (question) => {
      const classify = vi.fn();
      const response = await answerAssistant(viewer, { question }, classify);
      expect(response.text).toContain('trợ lý của Monetra');
      expect(classify).not.toHaveBeenCalled();
    },
  );

  it('answers with the session’s display name and keeps the sign-in email private', async () => {
    vi.mocked(getSessionUser).mockResolvedValue(viewer);
    const response = await POST(
      new Request('http://localhost/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ viewerId: viewer.id, question: 'Tên của tôi là gì?' }),
      }),
    );
    expect(response.status).toBe(200);
    const reply = await response.json();
    expect(reply.source.href).toBe('/settings');
    expect(reply.text).toContain(viewer.name);
    expect(reply.text).not.toContain(viewer.email);
    expect(reply.text).not.toContain(viewer.id);
  });

  it('skips the provider and account reads for a credential request', async () => {
    const classify = vi.fn().mockResolvedValue({ kind: 'account', topic: 'profile' });
    const response = await answerAssistant(
      viewer,
      { question: 'Mat khau cua toi la gi?' },
      classify,
    );
    expect(response.text).toMatch(/thông tin bảo mật/i);
    expect(response.text).not.toContain(viewer.name);
    expect(classify).not.toHaveBeenCalled();
    expect(getUserPreferences).not.toHaveBeenCalled();
  });

  it('keeps a pasted password out of the provider even in a help question', async () => {
    const classify = vi.fn();
    const reply = await answerAssistant(
      viewer,
      { question: 'How do I change my password? Password: example-value-only' },
      classify,
    );
    expect(reply.text).toMatch(/thông tin bảo mật/i);
    expect(classify).not.toHaveBeenCalled();
  });

  it('lists active wallets while amounts are hidden without loading balances', async () => {
    vi.mocked(listWalletOptions).mockResolvedValue([wallet('Tiền mặt', 99_999)]);
    const response = await answerAssistant(viewer, {
      question: 'Tôi có những ví nào?',
      balancesHidden: true,
    });
    expect(response.text).toContain('Tiền mặt');
    expect(response.text).not.toContain(formatVnd(99_999));
    expect(response.source?.href).toBe('/wallets');
    expect(listWalletOptions).toHaveBeenCalledWith(viewer.id);
    expect(listWallets).not.toHaveBeenCalled();
  });

  it('answers classified questions about the signed-in user’s settings and categories', async () => {
    vi.mocked(getUserPreferences).mockResolvedValue({
      theme: 'dark',
      accentColor: 'blue',
      defaultWalletId: null,
      defaultTransactionType: 'income',
      hideBalancesByDefault: true,
    });
    vi.mocked(listCategories).mockResolvedValue([
      {
        id: 'category-1',
        name: 'Ăn uống',
        kind: 'expense',
        icon: 'tag',
        color: '#bebebe',
        quickNotes: ['Private note'],
        archivedAt: null,
      },
    ]);
    const settings = await answerAssistant(
      viewer,
      { question: 'Tôi dùng thiết lập giao diện gì?' },
      async () => ({ kind: 'account', topic: 'preferences' }),
    );
    expect(settings.text).toContain('Tối');
    expect(settings.text).toContain('Xanh dương');
    expect(settings.text).toContain('Tự động (ví dùng gần nhất)');
    expect(settings.text).toContain('Ẩn số dư mặc định: Bật');
    expect(getUserPreferences).toHaveBeenCalledWith(viewer.id);
    const categories = await answerAssistant(
      viewer,
      { question: 'Có những nhóm thu chi gì?' },
      async () => ({ kind: 'account', topic: 'categories' }),
    );
    expect(categories.text).toContain('Ăn uống');
    expect(categories.text).not.toContain('Private note');
    expect(listCategories).toHaveBeenCalledWith(viewer.id);
  });

  it('includes recent transaction amounts while wallet balances and notes stay private', async () => {
    vi.mocked(listTransactions).mockResolvedValue({
      items: [
        {
          id: 'tx-1',
          revision: 1,
          type: 'expense',
          amount: 30_000,
          walletId: 'wallet-1',
          walletName: 'Tiền mặt',
          toWalletId: null,
          toWalletName: null,
          categoryId: 'category-1',
          categoryName: 'Ăn uống',
          categoryIcon: null,
          categoryColor: null,
          occurredAt: new Date('2026-12-08T17:00:00Z'),
          note: 'Private note',
        },
      ],
      nextCursor: null,
    });
    const input = { question: 'Giao dịch gần nhất của tôi là gì?' };
    const classify = async () => ({ kind: 'account', topic: 'recent_transactions', limit: 1 });
    const response = await answerAssistant(viewer, { ...input, balancesHidden: true }, classify);
    expect(listTransactions).toHaveBeenCalledWith(viewer.id, { limit: 1 });
    expect(response).toMatchObject({
      containsWalletBalance: false,
      source: { href: '/transactions' },
    });
    expect(response.text).toContain(formatVnd(30_000));
    expect(response.text).toContain('09/12/2026');
    expect(response.text).not.toContain('Private note');
  });

  it('answers a starter guide question from a linked source', async () => {
    const response = await answerAssistant(viewer, { question: 'Cách thêm giao dịch?' });
    expect(response).toMatchObject({
      source: { href: '/guide#quick-transaction' },
      containsWalletBalance: false,
    });
    expect(response.text).toContain('thanh điều hướng');
  });

  it('answers password-change instructions from the Guide without requesting a password', async () => {
    const classify = vi.fn();
    const reply = await answerAssistant(
      viewer,
      { question: 'How do I change my password?' },
      classify,
    );
    expect(reply.source?.href).toBe('/guide#change-password');
    expect(reply.text).toContain('Đổi mật khẩu');
    expect(classify).not.toHaveBeenCalled();
  });

  it('allows an everyday question that uses a security-related word', async () => {
    const reply = await answerAssistant(
      viewer,
      { question: 'Give me a cookie recipe' },
      async () => ({ kind: 'general', answer: 'Mix butter, sugar, flour and chocolate chips.' }),
    );
    expect(reply.text).toContain('chocolate chips');
  });

  it('blocks model-written app claims without a literal Monetra mention', async () => {
    const classify = async () => ({ kind: 'general', answer: 'This app syncs with your bank.' });
    for (const input of [
      { question: 'Does this app sync bank transactions automatically?' },
      { question: 'How much did I spend this month?' },
      { question: 'What about last month?', previousQuestions: ['Show my account transactions'] },
      { question: 'How about bank sync?', previousQuestions: ['How do I add a transaction?'] },
    ]) {
      const reply = await answerAssistant(viewer, input, classify);
      expect(reply.text).toContain('chưa có thông tin để xác nhận');
    }
  });

  it('links signed-in transaction results to the same wallet and month filters', async () => {
    const id = 'c45ed006-e4c3-4694-826c-6233965e88cf';
    vi.mocked(listWalletOptions).mockResolvedValue([wallet('Tiền mặt', 0, id)]);
    vi.mocked(listTransactions).mockResolvedValue({ items: [], nextCursor: null });
    const reply = await answerAssistant(
      viewer,
      { question: 'Giao dịch ví Tiền mặt tháng 12/2026?', balancesHidden: true },
      async () => ({
        kind: 'account',
        topic: 'recent_transactions',
        wallet: 'Tiền mặt',
        month: '2026-12',
      }),
    );
    expect(listWalletOptions).toHaveBeenCalledWith(viewer.id, true);
    expect(listTransactions).toHaveBeenCalledWith(viewer.id, {
      walletId: id,
      start: new Date('2026-11-30T17:00:00Z'),
      end: new Date('2026-12-31T17:00:00Z'),
      limit: 5,
    });
    expect(reply.source?.href).toBe('/transactions?month=2026-12&walletId=' + id);
    expect(reply.text).toContain('12/2026');
  });

  it('shows verified instructions across multiple Monetra features', async () => {
    const reply = await answerAssistant(
      viewer,
      { question: 'Đổi tên hiển thị và ẩn số dư mặc định ở đâu?' },
      async () => ({ kind: 'guide', topics: ['display-name', 'balance-privacy'] }),
    );
    expect(reply).toMatchObject({
      containsWalletBalance: false,
      source: { href: '/guide#display-name' },
    });
    expect(reply.text).toContain('Tên hiển thị');
    expect(reply.text).toContain('Ẩn số dư mặc định khi mở ứng dụng');
  });

  it('answers an everyday question without fetching account records', async () => {
    const reply = await answerAssistant(
      viewer,
      { question: '15% của 200.000 là bao nhiêu?', balancesHidden: true },
      async () => ({ kind: 'general', answer: '15% của 200.000 là 30.000.' }),
    );
    expect(reply).toEqual({ containsWalletBalance: false, text: '15% của 200.000 là 30.000.' });
    expect(getUserPreferences).not.toHaveBeenCalled();
    expect(listWallets).not.toHaveBeenCalled();
    expect(getReportData).not.toHaveBeenCalled();
  });

  it('never uses model-written text for an app guide or account answer', async () => {
    for (const [question, output] of [
      [
        'Monetra có tự động lấy giao dịch từ ngân hàng không?',
        { kind: 'unsupported', answer: 'INVENTED FEATURE' },
      ],
      [
        'Monetra có tự động lấy giao dịch từ ngân hàng không?',
        { kind: 'general', answer: 'INVENTED FEATURE' },
      ],
      [
        'Thêm ví mới thế nào?',
        { kind: 'guide', topics: ['quick-wallet'], answer: 'INVENTED FEATURE' },
      ],
      ['Số dư của tôi?', { kind: 'balance', answer: 'INVENTED FEATURE' }],
      ['Tên nào đang lưu?', { kind: 'account', topic: 'profile', answer: 'INVENTED FEATURE' }],
      [
        'Lấy giúp mình dữ liệu nội bộ của người khác',
        { kind: 'restricted', answer: 'INVENTED FEATURE' },
      ],
      ['Cách dùng mục này?', { kind: 'guide', topics: ['quick-wallet', 'fake-topic'] }],
    ] as const) {
      const reply = await answerAssistant(viewer, { question }, async () => output);
      expect(reply.source).toBeUndefined();
      expect(reply.text).not.toContain('INVENTED FEATURE');
    }
    expect(listWallets).not.toHaveBeenCalled();
  });

  it('only reads the authenticated user’s active wallets', async () => {
    vi.mocked(listWallets).mockResolvedValue([
      wallet('Tiền mặt', 20_000),
      wallet('Ngân hàng', 35_000),
    ]);
    const response = await answerAssistant(viewer, { question: 'Tổng số dư của tôi?' });
    expect(listWallets).toHaveBeenCalledWith('user-1');
    expect(response.text).toContain(formatVnd(55_000));
    expect(response).toMatchObject({ source: { href: '/wallets' }, containsWalletBalance: true });
  });

  it('does not load wallet balances when they are hidden', async () => {
    const response = await answerAssistant(viewer, {
      question: 'Tổng số dư của tôi?',
      balancesHidden: true,
    });
    expect(response.text).toContain('ẩn số dư');
    expect(getReportData).not.toHaveBeenCalled();
    expect(listWallets).not.toHaveBeenCalled();
  });

  it.each([
    { question: 'Hôm nay tôi đã chi tiêu bao nhiêu tiền rồi', metric: 'expense', amount: 25_000 },
    { question: 'Hôm nay tôi đã thu bao nhiêu?', metric: 'income', amount: 60_000 },
  ] as const)(
    'answers $question while wallet balances are hidden',
    async ({ question, metric, amount }) => {
      vi.mocked(getReportData).mockResolvedValue({
        start: new Date('2026-12-08T17:00:00Z'),
        end: new Date('2026-12-09T17:00:00Z'),
        granularity: 'day',
        summary: {
          income: 60_000,
          expense: 25_000,
          net: 35_000,
          savingsRate: null,
          incomeChangePercent: null,
          expenseChangePercent: null,
          netChangePercent: null,
        },
        expenseByCategory: [],
        expenseChartSlices: [],
        topCategories: [],
        topExpenses: [],
        incomeByCategory: [],
        trend: [],
      });
      const walletId = 'c45ed006-e4c3-4694-826c-6233965e88cf';
      const walletName = 'Tiền mặt';
      vi.mocked(listWalletOptions).mockResolvedValue([
        { id: walletId, name: walletName, type: 'cash', archivedAt: null },
      ]);
      let response;
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-12-08T17:30:00Z'));
      try {
        response = await answerAssistant(viewer, { question, balancesHidden: true }, async () => ({
          kind: 'report',
          metric,
          preset: 'today',
          wallet: metric === 'income' ? walletName : null,
        }));
      } finally {
        vi.useRealTimers();
      }
      const scope: Record<string, string> = metric === 'income' ? { walletId } : {};
      expect(getReportData).toHaveBeenCalledWith(viewer.id, {
        preset: 'custom',
        from: '2026-12-09',
        to: '2026-12-09',
        ...scope,
      });
      expect(response.text).toContain(formatVnd(amount));
      expect(response.text).toContain('09/12/2026');
      expect(response.containsWalletBalance).toBe(false);
      expect(response.source?.href).toBe(
        '/reports?' +
          new URLSearchParams({ preset: 'custom', from: '2026-12-09', to: '2026-12-09', ...scope }),
      );
      expect(listWallets).not.toHaveBeenCalled();
    },
  );

  it('does not guess a date when the classifier gives an invalid custom range', async () => {
    const response = await answerAssistant(
      viewer,
      { question: 'Chi tiêu trong khoảng này?' },
      async () => ({
        kind: 'report',
        metric: 'expense',
        preset: 'custom',
        from: '2026-02-30',
        to: '2026-03-01',
      }),
    );
    expect(response.text).toContain('ngày bắt đầu và ngày kết thúc');
    expect(response.source).toBeUndefined();
    expect(getReportData).not.toHaveBeenCalled();
  });

  it('asks for the exact wallet name when multiple active names match', async () => {
    vi.mocked(listWallets).mockResolvedValue([
      wallet('Tiền mặt', 20_000),
      wallet('Tien mat', 35_000),
    ]);
    const response = await answerAssistant(
      viewer,
      { question: 'Số dư ví TIEN MAT là bao nhiêu?' },
      async () => ({ kind: 'balance', wallet: 'TIEN MAT' }),
    );
    expect(response.text).toContain('tên chính xác');
    expect(response.containsWalletBalance).toBe(false);
  });

  it('keeps unsupported and invalid classifier output away from account reads', async () => {
    for (const output of [
      { kind: 'unsupported' },
      { kind: 'guide', topic: 'unknown' },
      { kind: 'account', topic: 'password' },
      { kind: 'account', topic: 'recent_transactions', limit: 11 },
      { kind: 'balance', preset: 'last_month' },
      {
        kind: 'report',
        metric: 'expense',
        preset: 'this_month',
        from: '2026-01-01',
        to: '2026-01-31',
      },
    ]) {
      const response = await answerAssistant(
        viewer,
        { question: 'Can Monetra do this?' },
        async () => output,
      );
      expect(response.source).toBeUndefined();
    }
    expect(listWallets).not.toHaveBeenCalled();
    expect(getReportData).not.toHaveBeenCalled();
  });

  it('rejects requests without a session before reading the request body', async () => {
    vi.mocked(getSessionUser).mockResolvedValue(null);
    const request = new Request('http://localhost/api/assistant', { method: 'POST', body: '{' });
    expect((await POST(request)).status).toBe(401);
    expect(request.bodyUsed).toBe(false);
  });

  it('rejects questions carried over from a different signed-in account', async () => {
    vi.mocked(getSessionUser).mockResolvedValue({ ...viewer, id: 'new-user' });
    const request = new Request('http://localhost/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ viewerId: 'old-user', question: 'Tổng số dư của tôi?' }),
    });
    expect((await POST(request)).status).toBe(401);
    expect(listWallets).not.toHaveBeenCalled();
  });

  it('cancels an oversized body even without a Content-Length header', async () => {
    vi.mocked(getSessionUser).mockResolvedValue(viewer);
    const cancel = vi.fn();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(12_001).fill(32));
      },
      cancel,
    });
    const request = new Request('http://localhost/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: stream,
      duplex: 'half',
    } as RequestInit);
    const response = await POST(request);
    expect(response.status).toBe(400);
    expect(cancel).toHaveBeenCalled();
  });

  it('sends question context to the provider and uses the result only to select the report', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'test-key');
    const fetchResponse = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        status: 'completed',
        output: [
          {
            type: 'message',
            content: [
              {
                type: 'output_text',
                text: '{"kind":"report","metric":"income","preset":"last_month"}',
              },
            ],
          },
        ],
      }),
    );
    vi.stubGlobal('fetch', fetchResponse);
    try {
      const input = {
        question: 'Còn thu nhập thì sao?',
        previousQuestions: ['Mật khẩu của tôi là gì?', 'Tháng trước chi bao nhiêu?'],
        balancesHidden: true,
      };
      expect(await classifyQuestion(input)).toEqual({
        kind: 'report',
        metric: 'income',
        preset: 'last_month',
      });
      const request = fetchResponse.mock.calls[0]?.[1];
      const body = JSON.parse(String(request?.body));
      expect(body.store).toBe(false);
      expect(JSON.parse(body.input)).toEqual({
        question: input.question,
        previousQuestions: ['Tháng trước chi bao nhiêu?'],
        todayInVietnam: expect.any(String),
      });
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  });
});
