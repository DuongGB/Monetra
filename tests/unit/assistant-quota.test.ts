import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/assistant/route';
import { getSessionUser } from '@/lib/session';

vi.mock('@/lib/session', () => ({ getSessionUser: vi.fn() }));
vi.mock('@/features/reports/service', () => ({ getReportData: vi.fn() }));
vi.mock('@/features/wallets/service', () => ({ listWallets: vi.fn(), listWalletOptions: vi.fn() }));
vi.mock('@/features/categories/service', () => ({ listCategories: vi.fn() }));
vi.mock('@/features/settings/service', () => ({ getUserPreferences: vi.fn() }));
vi.mock('@/features/transactions/service', () => ({ listTransactions: vi.fn() }));
vi.mock('@/features/assistant/rate-limit', () => ({ reserveAssistantRequest: reserveRequest }));

const { reserveRequest } = vi.hoisted(() => ({
  reserveRequest: vi.fn<(userId: string) => Promise<number | null>>(),
}));
const viewer = { id: 'user-1', name: 'Mai Nguyễn', email: 'login@example.com' };
const generalQuestion = '15% của 200.000 là bao nhiêu?';

function submit(question: string) {
  return POST(
    new Request('http://localhost/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ viewerId: viewer.id, question }),
    }),
  );
}

describe('assistant provider quota', () => {
  const fetchProvider = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getSessionUser).mockResolvedValue(viewer);
    vi.stubEnv('OPENAI_API_KEY', 'test-key');
    vi.stubGlobal(
      'fetch',
      fetchProvider.mockResolvedValue(
        Response.json({
          status: 'completed',
          output: [
            {
              type: 'message',
              content: [{ type: 'output_text', text: '{"kind":"general","answer":"30.000."}' }],
            },
          ],
        }),
      ),
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('sends allowed questions to the provider after reserving quota for the session user', async () => {
    reserveRequest.mockResolvedValue(null);

    const response = await submit(generalQuestion);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ text: '30.000.' });
    expect(reserveRequest).toHaveBeenCalledExactlyOnceWith(viewer.id);
    expect(reserveRequest).toHaveBeenCalledBefore(fetchProvider);
  });

  it('returns a retry delay and skips the provider once the account hits its limit', async () => {
    reserveRequest.mockResolvedValue(17);

    const response = await submit(generalQuestion);

    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('17');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toMatchObject({ error: expect.stringContaining('17 giây') });
    expect(fetchProvider).not.toHaveBeenCalled();
  });

  it('still answers starter questions when the account has reached its limit', async () => {
    reserveRequest.mockResolvedValue(17);

    const response = await submit('Cách thêm giao dịch?');

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ source: { href: '/guide#quick-transaction' } });
    expect(reserveRequest).not.toHaveBeenCalled();
    expect(fetchProvider).not.toHaveBeenCalled();
  });

  it('does not send questions to the provider when quota storage fails', async () => {
    reserveRequest.mockRejectedValue(new Error('Unavailable'));

    const response = await submit(generalQuestion);

    expect(response.status).toBe(503);
    expect(fetchProvider).not.toHaveBeenCalled();
  });

  it('does not reserve quota when the provider is unconfigured', async () => {
    vi.stubEnv('OPENAI_API_KEY', '');

    const response = await submit(generalQuestion);

    expect(response.status).toBe(503);
    expect(reserveRequest).not.toHaveBeenCalled();
    expect(fetchProvider).not.toHaveBeenCalled();
  });
});
