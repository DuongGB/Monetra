import { AssistantUnavailableError, classifyQuestion } from '@/features/assistant/classifier';
import { reserveAssistantRequest } from '@/features/assistant/rate-limit';
import { assistantSubmissionSchema } from '@/features/assistant/schema';
import { answerAssistant } from '@/features/assistant/service';
import { getSessionUser } from '@/lib/session';

const MAX_BODY_BYTES = 12_000;
const signInMessage = 'Vui lòng đăng nhập lại để dùng trợ lý.';

class AssistantRateLimitError extends Error {
  constructor(readonly retryAfter: number) {
    super('Assistant request quota exceeded');
  }
}

function reply(body: object, status = 200, headers?: Record<string, string>): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

async function readQuestion(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let body = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return JSON.parse(body + decoder.decode());
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
  } catch {
    await reader.cancel().catch(() => undefined);
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request): Promise<Response> {
  const viewer = await getSessionUser();
  if (!viewer) return reply({ error: signInMessage }, 401);

  if (
    request.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json' ||
    Number(request.headers.get('content-length')) > MAX_BODY_BYTES
  ) {
    return reply({ error: 'Câu hỏi không hợp lệ.' }, 400);
  }
  const input = assistantSubmissionSchema.safeParse(await readQuestion(request));
  if (!input.success) return reply({ error: 'Câu hỏi không hợp lệ.' }, 400);
  const { viewerId, ...question } = input.data;
  if (viewerId !== viewer.id) return reply({ error: signInMessage }, 401);

  try {
    const answer = await answerAssistant(
      { id: viewer.id, name: viewer.name },
      question,
      async (input) => {
        if (!process.env.OPENAI_API_KEY?.trim()) throw new AssistantUnavailableError();
        const retryAfter = await reserveAssistantRequest(viewer.id);
        if (retryAfter !== null) throw new AssistantRateLimitError(retryAfter);
        return classifyQuestion(input);
      },
    );
    return reply(answer);
  } catch (error) {
    if (error instanceof AssistantRateLimitError) {
      return reply(
        {
          error: `Bạn đã gửi nhiều câu hỏi trong thời gian ngắn. Vui lòng thử lại sau ${error.retryAfter} giây hoặc chọn một câu hỏi gợi ý.`,
        },
        429,
        { 'Retry-After': String(error.retryAfter) },
      );
    }
    if (error instanceof AssistantUnavailableError) {
      return reply(
        {
          error:
            'Trợ lý chưa thể xử lý câu hỏi này. Bạn có thể thử câu hỏi gợi ý hoặc thử lại sau.',
        },
        503,
      );
    }
    return reply({ error: 'Trợ lý gặp sự cố. Vui lòng thử lại.' }, 503);
  }
}
