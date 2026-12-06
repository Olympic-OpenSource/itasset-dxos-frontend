// SPDX-License-Identifier: Apache-2.0
import {
  AlertCircle,
  Bot,
  Check,
  Copy,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  User,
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
import { SUGGESTED_FINOPS_QUESTIONS } from './finopsHelpers';

const MAX_HISTORY_MESSAGES = 12;
const MIN_MESSAGE_LENGTH = 2;
const MAX_MESSAGE_LENGTH = 1000;

type FeedbackRating = 'up' | 'down' | null;

interface ChatEntry extends FinOpsChatMessage {
  id: string;
  createdAtLabel: string;
  model?: string;
  sources?: string[];
  updatedAt?: string;
  toolCalls?: string[];
  requestId?: string;
}

export interface FinOpsChatbotProps {
  selectedRecommendationId?: string | null;
  selectedRecommendationLabel?: string | null;
  dashboardView?: string;
  selectedMetric?: string | null;
  onClearContext?: () => void;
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

export function FinOpsChatbot({
  selectedRecommendationId = null,
  selectedRecommendationLabel = null,
  dashboardView = 'finops-ai',
  selectedMetric = null,
  onClearContext,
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
    if (el && (messages.length > 0 || isSending)) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, isSending]);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 140)}px`;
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

    const nowLabel = new Date().toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userEntry: ChatEntry = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAtLabel: nowLabel,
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
        createdAtLabel: new Date().toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        model: response.model,
        sources: response.sources,
        updatedAt: response.updated_at,
        toolCalls: response.tool_calls,
        requestId: response.request_id,
      };
      setMessages((prev) => [...prev, assistantEntry]);
    } catch (err: unknown) {
      setErrorMessage(formatChatError(err));
      setLastFailedPrompt(trimmed);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void dispatchMessage(inputValue);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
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

  return (
    <section
      aria-label="FinOps Assistant"
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[var(--color-border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">FinOps Assistant</h2>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Trợ lý AI giúp bạn hiểu chi phí IT, quản lý tài sản và tìm cơ hội tối ưu ngân sách.
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Xóa hội thoại
          </button>
        )}
      </div>

      {/* Message History / Welcome Screen */}
      <div
        ref={scrollContainerRef}
        aria-live="polite"
        className="mt-4 max-h-[440px] min-h-[240px] space-y-3 overflow-y-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4"
      >
        {messages.length === 0 ? (
          <div className="mx-auto max-w-2xl py-4 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
              <Bot className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-medium text-[var(--color-text)]">
              Xin chào! Tôi có thể giúp bạn hiểu rõ hơn về chi phí và tài sản IT của doanh nghiệp.
            </p>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Chọn nhanh một gợi ý bên dưới hoặc đặt câu hỏi bằng tiếng Việt tự nhiên:
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {SUGGESTED_FINOPS_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={isSending}
                  onClick={() => void dispatchMessage(q)}
                  className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] shadow-2xs transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const currentRating = ratings[msg.id] ?? null;
            return (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[var(--color-primary)] text-white'
                      : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]'
                  }`}
                >
                  {msg.role === 'assistant' ? (
                    <ChatMarkdown content={msg.content} />
                  ) : (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  )}

                  <div
                    className={`mt-2 flex flex-wrap items-center justify-between gap-2 border-t pt-1.5 text-[11px] ${
                      msg.role === 'user'
                        ? 'border-white/20 text-white/80'
                        : 'border-[var(--color-border)] text-[var(--color-text-muted)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>{msg.createdAtLabel}</span>
                      {msg.sources && msg.sources.length > 0 && (
                        <span>• Nguồn: {msg.sources.join(', ')}</span>
                      )}
                      {msg.toolCalls && msg.toolCalls.length > 0 && (
                        <span>• Công cụ: {msg.toolCalls.join(', ')}</span>
                      )}
                      {msg.model && <span>• Model: {msg.model}</span>}
                      {msg.updatedAt && <span>• Cập nhật: {msg.updatedAt}</span>}
                    </div>

                    {msg.role === 'assistant' && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleCopy(msg.id, msg.content)}
                          aria-label="Sao chép câu trả lời"
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3 w-3 text-[var(--color-success)]" />
                              <span className="text-[var(--color-success)]">Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Sao chép</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label="Đánh giá hữu ích"
                          aria-pressed={currentRating === 'up'}
                          onClick={() => handleRate(msg.id, 'up')}
                          className={`rounded p-1 hover:bg-[var(--color-surface-muted)] ${
                            currentRating === 'up'
                              ? 'text-[var(--color-success)]'
                              : 'text-[var(--color-text-muted)]'
                          }`}
                        >
                          <ThumbsUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label="Đánh giá chưa hữu ích"
                          aria-pressed={currentRating === 'down'}
                          onClick={() => handleRate(msg.id, 'down')}
                          className={`rounded p-1 hover:bg-[var(--color-surface-muted)] ${
                            currentRating === 'down'
                              ? 'text-[var(--color-danger)]'
                              : 'text-[var(--color-text-muted)]'
                          }`}
                        >
                          <ThumbsDown className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {msg.role === 'user' && (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            );
          })
        )}

        {isSending && (
          <div className="flex items-center gap-2 text-xs text-[var(--color-text-secondary)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--color-primary)]" />
            <span>FinOps Assistant đang phân tích dữ liệu...</span>
          </div>
        )}
      </div>

      {/* Quick Suggestions strip during active conversation */}
      {messages.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {SUGGESTED_FINOPS_QUESTIONS.slice(0, 3).map((q) => (
            <button
              key={q}
              type="button"
              disabled={isSending}
              onClick={() => void dispatchMessage(q)}
              className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 px-2.5 py-1 text-[11px] font-medium text-[var(--color-text-secondary)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Error State & Retry */}
      {errorMessage && (
        <div
          role="alert"
          className="mt-3 flex flex-col gap-2 rounded-lg border border-red-200 bg-[var(--color-danger-soft)] p-3 text-xs text-[var(--color-danger)] sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          {lastFailedPrompt && (
            <button
              type="button"
              onClick={() => void dispatchMessage(lastFailedPrompt, true)}
              className="inline-flex shrink-0 items-center gap-1 self-start rounded-md border border-red-300 bg-white px-2.5 py-1 font-medium text-[var(--color-danger)] hover:bg-red-50"
            >
              <RefreshCw className="h-3 w-3" />
              Thử lại
            </button>
          )}
        </div>
      )}

      {/* Active Dashboard / Recommendation Context Pill */}
      {selectedRecommendationId && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-[var(--color-primary-soft)] px-3 py-1.5 text-xs text-[var(--color-primary)]">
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

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="mt-3 flex items-end gap-2">
        <textarea
          ref={textareaRef}
          rows={1}
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isSending}
          placeholder="Hỏi về chi phí hoặc tài sản IT của bạn..."
          aria-label="Hỏi về chi phí hoặc tài sản IT của bạn"
          className="max-h-[140px] flex-1 resize-none rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isSending || inputValue.trim().length === 0}
          className="inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          Gửi
        </button>
      </form>
      <p className="mt-1.5 text-[11px] text-[var(--color-text-muted)]">
        Nhấn <kbd className="rounded border border-[var(--color-border)] px-1 font-mono">Enter</kbd> để gửi,{' '}
        <kbd className="rounded border border-[var(--color-border)] px-1 font-mono">Shift + Enter</kbd> để xuống dòng.
      </p>
    </section>
  );
}
