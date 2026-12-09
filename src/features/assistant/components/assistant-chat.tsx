'use client';

import {
  ArrowRight,
  ArrowUp,
  BarChart3,
  ChevronRight,
  LockKeyhole,
  type LucideIcon,
  Plus,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { useUserPreferences } from '@/components/user-preferences-provider';
import { authClient } from '@/lib/auth-client';
import {
  type AssistantReply,
  MAX_PREVIOUS_QUESTIONS,
  MAX_QUESTION_LENGTH,
  STARTER_QUESTIONS,
  type StarterQuestionId,
} from '../chat';
import styles from './assistant-chat.module.css';

type Turn = {
  id: number;
  question: string;
  reply?: AssistantReply;
  error?: string;
};

const starterIcons: Record<StarterQuestionId, LucideIcon> = {
  'add-transaction': Plus,
  'wallet-balance': Wallet,
  'monthly-spending': BarChart3,
};
const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-700 dark:focus-visible:outline-accent-400';
const assistantMark =
  'grid shrink-0 place-items-center bg-accent-100 text-accent-900 dark:bg-accent-950 dark:text-accent-300';
const composerError = 'Không thể gửi câu hỏi. Vui lòng thử lại.';

interface AssistantChatProps {
  viewerId: string;
  suppressed: boolean;
}

export function AssistantChat(props: AssistantChatProps) {
  const router = useRouter();
  const { data, error, isPending } = authClient.useSession();
  // The authenticated layout already verified this viewer. A failed refresh
  // doesn't invalidate that session, but a confirmed sign-out or switch does.
  if (data ? data.user.id !== props.viewerId : !isPending && (!error || error.status === 401)) {
    return null;
  }
  return (
    <AssistantConversation
      key={props.viewerId}
      {...props}
      onSessionExpired={() => router.refresh()}
    />
  );
}

function AssistantConversation({
  viewerId,
  suppressed,
  onSessionExpired,
}: AssistantChatProps & { onSessionExpired: () => void }) {
  const { balancesHidden } = useUserPreferences();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const panelId = useId();
  const position = useRef<HTMLDivElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const sequence = useRef(0);
  const inFlight = useRef(false);
  const shown = open && !suppressed;
  const lastTurn = turns.at(-1);
  const pending = Boolean(lastTurn && !lastTurn.error && !lastTurn.reply);

  useEffect(() => {
    if (shown) {
      const target = window.matchMedia('(min-width: 768px)').matches ? input : close;
      target.current?.focus({ preventScroll: true });
    }
  }, [shown]);

  useEffect(() => {
    if (shown && transcript.current) {
      transcript.current.scrollTop = turns.length ? transcript.current.scrollHeight : 0;
    }
  }, [shown, turns]);

  useEffect(() => {
    const anchor = position.current;
    const viewport = window.visualViewport;
    if (!shown || !anchor || !viewport) return;

    const resetViewport = () => {
      anchor.style.removeProperty('--chat-visible-height');
      anchor.style.removeProperty('--chat-keyboard-inset');
      anchor.removeAttribute('data-keyboard-open');
    };

    const fitVisibleViewport = () => {
      const obscuredHeight = window.innerHeight - viewport.height;
      if (viewport.scale !== 1 || obscuredHeight < 100) {
        resetViewport();
        return;
      }

      // Mobile keyboards can shrink and pan the visual viewport without resizing the layout.
      const keyboardInset = Math.max(0, obscuredHeight - viewport.offsetTop);
      anchor.style.setProperty('--chat-visible-height', `${viewport.height}px`);
      anchor.style.setProperty('--chat-keyboard-inset', `${keyboardInset}px`);
      anchor.setAttribute('data-keyboard-open', '');
    };

    fitVisibleViewport();
    viewport.addEventListener('resize', fitVisibleViewport);
    viewport.addEventListener('scroll', fitVisibleViewport);
    return () => {
      viewport.removeEventListener('resize', fitVisibleViewport);
      viewport.removeEventListener('scroll', fitVisibleViewport);
      resetViewport();
    };
  }, [shown]);

  function dismiss(restoreFocus = true) {
    setOpen(false);
    if (restoreFocus) requestAnimationFrame(() => launcher.current?.focus({ preventScroll: true }));
  }

  function focusAfterAction() {
    const target = window.matchMedia('(min-width: 768px)').matches ? input : transcript;
    target.current?.focus({ preventScroll: true });
  }

  async function submitQuestion(question: string, retryId?: number) {
    const trimmed = question.trim();
    if (!trimmed || inFlight.current) return;
    inFlight.current = true;

    const id = retryId ?? ++sequence.current;
    const previousQuestions = turns
      .filter((turn) => turn.id < id)
      .slice(-MAX_PREVIOUS_QUESTIONS)
      .map((turn) => turn.question);
    const turn = { id, question: trimmed };
    const updateTurn = (partial: Partial<Turn>) => {
      setTurns((current) =>
        current.map((item) => (item.id === id ? { ...turn, ...partial } : item)),
      );
    };

    if (retryId !== undefined) {
      updateTurn({});
    } else {
      setTurns((current) => [...current, turn]);
      setDraft('');
    }

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ viewerId, question: trimmed, previousQuestions, balancesHidden }),
      });
      if (response.ok) {
        updateTurn({ reply: (await response.json()) as AssistantReply });
      } else if (response.status === 401) {
        setTurns([]);
        setDraft('');
        dismiss(false);
        onSessionExpired();
      } else {
        const body: { error?: string } = await response.json().catch(() => ({}));
        updateTurn({ error: body.error || composerError });
      }
    } catch {
      updateTurn({ error: composerError });
    } finally {
      inFlight.current = false;
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitQuestion(draft);
  }

  if (suppressed) return null;

  return (
    <div ref={position} data-open={shown} className={`${styles.anchor} fixed z-40`}>
      <section
        id={panelId}
        role="dialog"
        aria-labelledby={`${panelId}-title`}
        inert={!shown}
        data-open={shown}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
            event.stopPropagation();
            dismiss();
          }
        }}
        className={`${styles.panel} absolute right-0 bottom-0 flex flex-col overflow-y-auto overscroll-contain rounded-3xl border border-stone-200 bg-white text-stone-900 shadow-[0_24px_64px_-20px_rgb(28_25_23_/_0.32),0_6px_16px_-10px_rgb(28_25_23_/_0.18)] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:shadow-black/60`}
      >
        <header
          className={`${styles.header} flex shrink-0 items-center gap-3 border-b border-stone-200/80 px-4 py-2.5 sm:px-5 dark:border-stone-800`}
        >
          <span className={`${assistantMark} size-10 rounded-xl`}>
            <Sparkles size={19} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={`${panelId}-title`} className="text-sm font-semibold tracking-tight">
              Trợ lý Monetra
            </h2>
            <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
              Monetra, tài khoản và hỏi đáp
            </p>
          </div>
          <button
            ref={close}
            type="button"
            onClick={() => dismiss()}
            aria-label="Đóng trợ lý"
            className={`grid size-11 shrink-0 place-items-center rounded-xl text-stone-600 transition-colors hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800 ${focusRing}`}
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        <div
          ref={transcript}
          role="log"
          aria-label="Cuộc trò chuyện"
          tabIndex={0}
          className={`${styles.transcript} min-h-0 flex-1 overflow-y-auto overscroll-contain bg-stone-50/70 px-4 py-5 text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-700 sm:px-5 dark:bg-stone-950/35 dark:focus-visible:outline-accent-400`}
        >
          <div
            className={turns.length === 0 ? 'flex min-h-full flex-col justify-center' : 'space-y-5'}
          >
            {turns.length === 0 && (
              <div className={`${styles.welcome} mb-5 text-center`}>
                <div
                  className={`${styles.welcomeMark} mx-auto mb-4 grid size-20 shrink-0 place-items-center rounded-full border border-accent-200/60 bg-accent-50/80 dark:border-accent-900/70 dark:bg-accent-950/45`}
                >
                  <span
                    className={`${assistantMark} ${styles.welcomeGlyph} size-13 rounded-2xl border border-accent-200/80 dark:border-accent-800/70`}
                  >
                    <Sparkles size={25} strokeWidth={1.7} aria-hidden="true" />
                  </span>
                </div>
                <div>
                  <h3 className="text-xl font-semibold tracking-tight sm:text-2xl">
                    Bạn muốn hỏi gì?
                  </h3>
                  <p
                    className={`${styles.welcomeDescription} mx-auto mt-1.5 max-w-64 text-sm leading-relaxed text-stone-600 dark:text-stone-400`}
                  >
                    Hỏi về Monetra, tài khoản của bạn hoặc những điều thường ngày.
                  </p>
                </div>
              </div>
            )}
            {turns.map((turn) => (
              <div key={turn.id} className="space-y-3">
                <p
                  className={`${styles.message} ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-accent-100/80 px-3.5 py-2.5 leading-relaxed wrap-anywhere text-accent-950 dark:bg-accent-950/85 dark:text-accent-100`}
                >
                  <span className="sr-only">Bạn. </span>
                  {turn.question}
                </p>
                {turn.reply && (
                  <div className={`${styles.message} flex items-start gap-2.5 pr-2`}>
                    <span className={`${assistantMark} size-8 rounded-lg`}>
                      <Sparkles size={15} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 pt-1">
                      <p className="leading-relaxed wrap-anywhere whitespace-pre-line text-stone-800 dark:text-stone-100">
                        {balancesHidden && turn.reply.containsWalletBalance
                          ? 'Số dư ví đang được ẩn.'
                          : turn.reply.text}
                      </p>
                      {turn.reply.source && !(balancesHidden && turn.reply.containsWalletBalance) && (
                        <Link
                          href={turn.reply.source.href}
                          onClick={() => dismiss(false)}
                          className={`group inline-flex min-h-11 items-center gap-1.5 rounded-sm text-xs font-semibold text-accent-800 underline-offset-4 hover:underline dark:text-accent-300 ${focusRing}`}
                        >
                          {turn.reply.source.label}
                          <ArrowRight
                            size={14}
                            aria-hidden="true"
                            className="motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
                          />
                        </Link>
                      )}
                    </div>
                  </div>
                )}
                {turn.error && (
                  <div
                    className={`${styles.message} rounded-xl border border-rose-200 bg-rose-50 px-3.5 pt-2.5 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/30 dark:text-rose-200`}
                  >
                    <p>{turn.error}</p>
                    {turn.id === lastTurn?.id && (
                      <button
                        type="button"
                        onClick={() => {
                          focusAfterAction();
                          void submitQuestion(turn.question, turn.id);
                        }}
                        className={`min-h-11 rounded-sm text-xs font-semibold underline underline-offset-4 ${focusRing}`}
                      >
                        Thử lại
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
            {(turns.length === 0 || lastTurn?.error) && (
              <div className="grid gap-2">
                {STARTER_QUESTIONS.map(({ id, question }) => {
                  const Icon = starterIcons[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        focusAfterAction();
                        void submitQuestion(question);
                      }}
                      className={`${styles.suggestion} group flex min-h-12 w-full items-center gap-2.5 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-left font-medium text-stone-800 transition-colors hover:border-accent-300 hover:bg-accent-50 motion-safe:transition-[background-color,border-color,translate] motion-safe:hover:-translate-y-px motion-safe:active:translate-y-px dark:border-stone-800 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-accent-800 dark:hover:bg-accent-950/35 ${focusRing}`}
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-stone-100 text-accent-800 transition-colors group-hover:bg-accent-100 dark:bg-stone-800 dark:text-accent-300 dark:group-hover:bg-accent-950">
                        <Icon size={16} aria-hidden="true" />
                      </span>
                      <span className="flex-1">{question}</span>
                      <ChevronRight
                        size={16}
                        aria-hidden="true"
                        className="shrink-0 text-stone-500 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 dark:text-stone-400"
                      />
                    </button>
                  );
                })}
              </div>
            )}
            {pending && (
              <p
                className={`${styles.message} flex items-center gap-2.5 text-stone-600 dark:text-stone-400`}
              >
                <span className={`${assistantMark} size-8 rounded-lg`}>
                  <Sparkles size={15} aria-hidden="true" />
                </span>
                <span>Đang tìm câu trả lời…</span>
              </p>
            )}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className={`${styles.composer} shrink-0 border-t border-stone-200/80 px-4 pt-3 pb-3.5 sm:px-5 dark:border-stone-800`}
        >
          <div className="flex items-center gap-1.5 rounded-2xl border border-stone-300 bg-stone-50 p-1.5 transition-[border-color,box-shadow] focus-within:border-accent-600 focus-within:ring-2 focus-within:ring-accent-200/80 dark:border-stone-700 dark:bg-stone-950/50 dark:focus-within:border-accent-500 dark:focus-within:ring-accent-900">
            <input
              ref={input}
              type="text"
              aria-label="Câu hỏi"
              aria-describedby={`${panelId}-privacy`}
              placeholder="Nhập câu hỏi của bạn…"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={MAX_QUESTION_LENGTH}
              autoComplete="off"
              className="min-h-11 min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-stone-500 md:text-sm dark:placeholder:text-stone-400"
            />
            <button
              type="submit"
              disabled={pending || !draft.trim()}
              aria-label="Gửi câu hỏi"
              className={`grid size-11 shrink-0 place-items-center rounded-xl bg-accent-900 text-white transition-colors enabled:hover:bg-accent-950 disabled:bg-stone-200 disabled:text-stone-500 motion-safe:transition-[background-color,color,scale] motion-safe:enabled:active:scale-95 dark:bg-accent-400 dark:text-stone-950 dark:enabled:hover:bg-accent-300 dark:disabled:bg-stone-800 dark:disabled:text-stone-400 ${focusRing}`}
            >
              <ArrowUp size={20} aria-hidden="true" />
            </button>
          </div>
          <p
            id={`${panelId}-privacy`}
            className="mt-2 flex items-start gap-1.5 text-xs leading-snug text-stone-600 dark:text-stone-400"
          >
            <LockKeyhole size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              Câu hỏi tự nhập có thể được gửi tới AI. Tránh nhập mật khẩu hoặc thông tin nhạy cảm.
            </span>
          </p>
        </form>
      </section>
      <button
        ref={launcher}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Mở trợ lý Monetra"
        aria-haspopup="dialog"
        aria-expanded={shown}
        aria-controls={panelId}
        className={`${shown ? 'invisible' : ''} flex h-12 min-w-12 items-center justify-center gap-2 rounded-full bg-accent-900 px-3.5 text-sm font-semibold text-white shadow-lg shadow-accent-950/20 transition-colors hover:bg-accent-950 motion-safe:transition-[background-color,translate,scale] motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-95 dark:bg-accent-400 dark:text-stone-950 dark:hover:bg-accent-300 ${focusRing}`}
      >
        <Sparkles size={19} aria-hidden="true" />
      </button>
    </div>
  );
}
