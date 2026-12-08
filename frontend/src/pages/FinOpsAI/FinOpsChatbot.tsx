// SPDX-License-Identifier: Apache-2.0
import {
  AlertCircle,
  Bot,
  Check,
  Copy,
  RefreshCw,
  SendHorizontal,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { sendFinOpsChatMessage } from '../../api/finops';
import type { ApiError, FinOpsChatMessage } from '../../api/types';
import { ChatMarkdown } from './ChatMarkdown';
import {
  SUGGESTED_FINOPS_QUESTIONS,
  describeChatModel,
  describeChatSource,
  describeChatTopic,
  isGroqFallback,
} from './finopsHelpers';

const MAX_HISTORY_MESSAGES = 12;
const MIN_MESSAGE_LENGTH = 2;
const MAX_MESSAGE_LENGTH = 1000;

type FeedbackRating = 'up' | 'down' | null;

interface ChatEntry extends FinOpsChatMessage {
  id: string;
  createdAtLabel: string;
  model?: string;
  sources?: string[];
  toolCalls?: string[];
  requestId?: string;
  allowed?: boolean;
}

export interface FinOpsChatbotProps {
  selectedRecommendationId?: string | null;
  selectedRecommendationLabel?: string | null;
  dashboardView?: string;
  selectedMetric?: string | null;
  onClearContext?: () => void;
  /** When given, a close button is shown in the header (used by the floating panel). */
  onClose?: () => void;
}

function formatChatError(err: unknown): string {
  const apiErr = err as ApiError;
  if (apiErr?.code === 'UNAUTHENTICATED' || apiErr?.status === 401) {
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại qua Keycloak để tiếp tục.';
  }
  if (apiErr?.code === 'FORBIDDEN' || apiErr?.status === 403) {
    return 'Bạn không có quyền sử dụng trợ lý FinOps hoặc truy vấn dữ liệu này.';
  }
  if (apiErr?.status === 400 || apiErr?.status === 422) {
    return apiErr?.message ?? 'Câu hỏi không hợp lệ. Vui lòng kiểm tra lại nội dung.';
  }
  if (apiErr?.status === 404 || apiErr?.status === 501) {
    return 'Backend Chat API (/api/v1/chatbot/ask) chưa được triển khai trên máy chủ.';
  }
  if (apiErr?.status === 429) {
    return 'Hệ thống đang vượt giới hạn tần suất (Rate Limit). Vui lòng thử lại sau ít giây.';
  }
  if (apiErr?.status === 503) {
    return 'Hiện tại trợ lý AI chưa thể kết nối. Dữ liệu dashboard vẫn có thể được sử dụng bình thường. Vui lòng thử lại sau.';
  }
  if (apiErr?.code === 'TIMEOUT' || apiErr?.status === 504) {
    return 'Yêu cầu tới FinOps Assistant quá thời gian chờ. Vui lòng thử lại.';
  }
  if (apiErr?.code === 'NETWORK_ERROR') {
    return 'Không thể kết nối tới máy chủ. Dữ liệu dashboard vẫn có thể dùng bình thường khi kết nối khôi phục.';
  }
  return (
    apiErr?.message ??
    'Hiện tại trợ lý AI chưa thể kết nối. Dữ liệu dashboard vẫn có thể được sử dụng bình thường. Vui lòng thử lại sau.'
  );
}

function timeLabel(): string {
  return new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function AnswerDetails({ msg }: { msg: ChatEntry }) {
  const engine = describeChatModel(msg.model);
  const topics = (msg.toolCalls ?? []).map(describeChatTopic);
  const sources = (msg.sources ?? [])
    .map(describeChatSource)
    .filter((s): s is string => Boolean(s));
  const offline = isGroqFallback(msg.sources);
  if (!engine && topics.length === 0 && sources.length === 0) return null;

  return (
    <details className="group text-[11px] text-[var(--color-text-muted)]">
      <summary className="cursor-pointer list-none select-none hover:text-[var(--color-text)] [&::-webkit-details-marker]:hidden">
        <span className="underline decoration-dotted underline-offset-2">Chi tiết</span>
      </summary>
      <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
        {topics.length > 0 && (
          <>
            <dt>Chủ đề:</dt>
            <dd>{topics.join(', ')}</dd>
          </>
        )}
        {engine && (
          <>
            <dt>Trả lời bởi:</dt>
            <dd>
              {engine}
              {offline && ' — AI trực tuyến tạm không khả dụng'}
            </dd>
          </>
        )}
        {sources.length > 0 && (
          <>
            <dt>Nguồn:</dt>
            <dd className="break-words">{sources.join(', ')}</dd>
          </>
        )}
      </dl>
    </details>
  );
}

export function FinOpsChatbot({
  selectedRecommendationId = null,
  selectedRecommendationLabel = null,
  dashboardView = 'finops-ai',
  selectedMetric = null,
  onClearContext,
  onClose,
}: FinOpsChatbotProps) {
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [ratings, setRatings] = useState<Record<string, FeedbackRating>>({});

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, isSending, errorMessage]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
  }, [inputValue]);

  const dispatchMessage = async (text: string, isRetry = false) => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;

    if (trimmed.length < MIN_MESSAGE_LENGTH) {
      setErrorMessage(`Câu hỏi cần tối thiểu ${MIN_MESSAGE_LENGTH} ký tự.`);
      return;
    }

    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      setErrorMessage(
        `Câu hỏi vượt quá giới hạn ${MAX_MESSAGE_LENGTH} ký tự. Vui lòng rút gọn nội dung.`,
      );
      return;
    }

    setErrorMessage(null);
    setLastFailedPrompt(null);

    const userEntry: ChatEntry = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAtLabel: timeLabel(),
    };

    const historySource = isRetry ? messages.slice(0, -1) : messages;
    const historySnapshot: FinOpsChatMessage[] = historySource
      .slice(-MAX_HISTORY_MESSAGES)
      .map(({ role, content }) => ({ role, content }));

    if (!isRetry) {
      setMessages((prev) => [...prev, userEntry]);
      setInputValue('');
    }
    setIsSending(true);

    const contextPayload =
      selectedRecommendationId || dashboardView || selectedMetric
        ? {
            ...(dashboardView ? { dashboard_view: dashboardView } : {}),
            ...(selectedMetric ? { selected_metric: selectedMetric } : {}),
            ...(selectedRecommendationId ? { recommendation_id: selectedRecommendationId } : {}),
            ...(selectedRecommendationLabel
              ? { recommendation_label: selectedRecommendationLabel }
              : {}),
          }
        : undefined;

    try {
      const response = await sendFinOpsChatMessage({
        message: trimmed,
        history: historySnapshot,
        context: contextPayload,
      });

      if (!response.reply || response.reply.trim().length === 0) {
        throw {
          code: 'SERVER_ERROR',
          status: 502,
          message: 'Backend trả về phản hồi rỗng từ trợ lý AI.',
        } satisfies ApiError;
      }

      const assistantEntry: ChatEntry = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: response.reply,
        createdAtLabel: timeLabel(),
        model: response.model,
        sources: response.sources,
        toolCalls: response.tool_calls,
        requestId: response.request_id,
        allowed: response.allowed,
      };
      setMessages((prev) => [...prev, assistantEntry]);
    } catch (err: unknown) {
      setErrorMessage(formatChatError(err));
      setLastFailedPrompt(trimmed);
    } finally {
      setIsSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void dispatchMessage(inputValue);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void dispatchMessage(inputValue);
    }
  };

  const handleClear = () => {
    setMessages([]);
    setErrorMessage(null);
    setLastFailedPrompt(null);
    setRatings({});
  };

  const handleCopy = async (id: string, content: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(content);
        setCopiedId(id);
        window.setTimeout(() => {
          setCopiedId((prev) => (prev === id ? null : prev));
        }, 2000);
      }
    } catch {
      // Ignore clipboard permission errors in restricted environments
    }
  };

  const handleRate = (id: string, value: 'up' | 'down') => {
    setRatings((prev) => ({
      ...prev,
      [id]: prev[id] === value ? null : value,
    }));
  };

  const iconButton =
    'inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]';

  return (
    <section
      aria-label="FinOps Assistant"
      className="flex h-full min-h-0 flex-1 flex-col bg-[var(--color-surface)]"
    >
      {/* Header */}
      <header className="flex shrink-0 items-center gap-3 border-b border-[var(--color-border)] px-4 py-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
          <Sparkles className="h-[18px] w-[18px]" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">FinOps Assistant</h2>
          <p className="truncate text-xs text-[var(--color-text-secondary)]">
            Hỏi về chi phí, tài sản và quy chế IT
          </p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Xóa hội thoại"
            title="Xóa hội thoại"
            className={iconButton}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ FinOps Assistant"
            title="Đóng (Esc)"
            className={iconButton}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </header>

      {/* Conversation: the only scrollable region */}
      <div
        ref={scrollContainerRef}
        aria-live="polite"
        className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-[var(--color-bg)] px-4 py-4"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-2 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
              <Bot className="h-6 w-6" />
            </div>
            <p className="mt-3 max-w-xs text-sm font-medium text-[var(--color-text)]">
              Xin chào! Tôi có thể giúp bạn hiểu rõ hơn về chi phí và tài sản IT của doanh nghiệp.
            </p>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Chọn một gợi ý hoặc tự đặt câu hỏi bằng tiếng Việt:
            </p>
            <div className="mt-4 flex w-full flex-col gap-2">
              {SUGGESTED_FINOPS_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={isSending}
                  onClick={() => void dispatchMessage(q)}
                  className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-left text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex flex-col items-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[var(--color-primary)] px-3.5 py-2 text-sm leading-relaxed text-white">
                    <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                  </div>
                  <span className="mt-1 text-[11px] text-[var(--color-text-muted)]">
                    {msg.createdAtLabel}
                  </span>
                </div>
              );
            }

            const currentRating = ratings[msg.id] ?? null;
            const refused = msg.allowed === false;
            return (
              <div key={msg.id} className="flex gap-2.5">
                <div
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                    refused
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                  }`}
                >
                  {refused ? <ShieldAlert className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </div>
                <div className="min-w-0 max-w-[88%] flex-1">
                  <div
                    className={`rounded-2xl rounded-tl-md border px-3.5 py-2.5 text-sm leading-relaxed break-words text-[var(--color-text)] ${
                      refused
                        ? 'border-amber-200 bg-amber-50'
                        : 'border-[var(--color-border)] bg-[var(--color-surface)]'
                    }`}
                  >
                    <ChatMarkdown content={msg.content} />
                  </div>
                  <div className="mt-1 flex flex-wrap items-start justify-between gap-x-3 gap-y-1 text-[11px] text-[var(--color-text-muted)]">
                    <div className="flex items-start gap-2">
                      <span>{msg.createdAtLabel}</span>
                      <AnswerDetails msg={msg} />
                    </div>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.content)}
                        aria-label="Sao chép câu trả lời"
                        title="Sao chép"
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3 w-3 text-[var(--color-success)]" />
                            <span className="text-[var(--color-success)]">Đã chép</span>
                          </>
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label="Đánh giá hữu ích"
                        aria-pressed={currentRating === 'up'}
                        title="Hữu ích"
                        onClick={() => handleRate(msg.id, 'up')}
                        className={`rounded p-1 hover:bg-[var(--color-surface-muted)] ${
                          currentRating === 'up' ? 'text-[var(--color-success)]' : ''
                        }`}
                      >
                        <ThumbsUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label="Đánh giá chưa hữu ích"
                        aria-pressed={currentRating === 'down'}
                        title="Chưa hữu ích"
                        onClick={() => handleRate(msg.id, 'down')}
                        className={`rounded p-1 hover:bg-[var(--color-surface-muted)] ${
                          currentRating === 'down' ? 'text-[var(--color-danger)]' : ''
                        }`}
                      >
                        <ThumbsDown className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}

        {isSending && (
          <div className="flex items-center gap-2.5" role="status">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
              <Bot className="h-4 w-4" />
            </div>
            <div className="flex items-center gap-2 rounded-2xl rounded-tl-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5">
              <span className="flex gap-1" aria-hidden="true">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--color-primary)] [animation-delay:-0.3s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--color-primary)] [animation-delay:-0.15s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--color-primary)]" />
              </span>
              <span className="text-xs text-[var(--color-text-secondary)]">Đang trả lời…</span>
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-[var(--color-danger-soft)] p-3 text-xs text-[var(--color-danger)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="flex-1">{errorMessage}</span>
            {lastFailedPrompt && (
              <button
                type="button"
                onClick={() => void dispatchMessage(lastFailedPrompt, true)}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-red-300 bg-white px-2 py-0.5 font-medium hover:bg-red-50"
              >
                <RefreshCw className="h-3 w-3" />
                Thử lại
              </button>
            )}
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-[var(--color-border)] px-3 pb-3 pt-2.5">
        {selectedRecommendationId && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-[var(--color-primary-soft)] px-2.5 py-1 text-xs text-[var(--color-primary)]">
            <span className="truncate">
              Đang hỏi theo ngữ cảnh:{' '}
              <strong className="font-semibold">
                {selectedRecommendationLabel || selectedRecommendationId}
              </strong>
            </span>
            {onClearContext && (
              <button
                type="button"
                onClick={onClearContext}
                aria-label="Bỏ ngữ cảnh đang chọn"
                className="rounded p-0.5 hover:bg-blue-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
        <form
          onSubmit={handleSubmit}
          className="flex items-end gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] py-1.5 pl-3 pr-1.5 focus-within:border-[var(--color-primary)] focus-within:ring-1 focus-within:ring-[var(--color-primary)]"
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            maxLength={MAX_MESSAGE_LENGTH + 1}
            placeholder="Hỏi về chi phí hoặc tài sản IT của bạn..."
            aria-label="Hỏi về chi phí hoặc tài sản IT của bạn"
            title="Enter để gửi, Shift + Enter để xuống dòng"
            className="max-h-[120px] flex-1 resize-none self-center bg-transparent py-1 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Gửi"
            title="Gửi (Enter)"
            disabled={isSending || inputValue.trim().length === 0}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)] text-white transition-colors hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SendHorizontal className="h-4 w-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
