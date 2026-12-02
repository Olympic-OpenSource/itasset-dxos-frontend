// SPDX-License-Identifier: Apache-2.0
import { AlertCircle, Bot, Loader2, RefreshCw, Send, Trash2, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { sendFinOpsChatMessage } from '../../api/finops';
import type { ApiError, FinOpsChatMessage } from '../../api/types';

export const SUGGESTED_FINOPS_QUESTIONS: readonly string[] = [
  'Chi phí Cloud tháng này là bao nhiêu?',
  'Phòng ban nào đang tiêu nhiều nhất?',
  'Tìm server có CPU dưới 5%.',
  'Tại sao AI đề xuất thu hồi tài nguyên này?',
  'Tôi có thể tiết kiệm bao nhiêu?',
  'Tìm các tài sản không có owner.',
];

const MAX_HISTORY_MESSAGES = 12;

interface ChatEntry extends FinOpsChatMessage {
  id: string;
  model?: string;
  sources?: string[];
  updatedAt?: string;
  toolCalls?: string[];
}

interface FinOpsChatbotProps {
  selectedRecommendationId?: string | null;
}

function formatChatError(err: unknown): string {
  const apiErr = err as ApiError;
  if (apiErr?.status === 404 || apiErr?.status === 501) {
    return 'Backend Chat API (/api/v1/finops/chat) chưa được triển khai trên máy chủ.';
  }
  if (apiErr?.status === 429) {
    return 'Hệ thống đang vượt giới hạn tần suất (Rate Limit). Vui lòng thử lại sau ít giây.';
  }
  if (apiErr?.status === 503) {
    return 'Dịch vụ Groq LLM hiện không khả dụng hoặc chưa cấu hình khóa API Groq ở Backend.';
  }
  if (apiErr?.code === 'TIMEOUT') {
    return 'Yêu cầu tới FinOps Chatbot quá thời gian chờ. Vui lòng thử lại.';
  }
  return apiErr?.message ?? 'Không thể kết nối tới Backend FinOps Chat API.';
}

export function FinOpsChatbot({ selectedRecommendationId = null }: FinOpsChatbotProps) {
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const dispatchMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;

    setErrorMessage(null);
    setLastFailedPrompt(null);

    const userEntry: ChatEntry = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const historySnapshot: FinOpsChatMessage[] = messages
      .slice(-MAX_HISTORY_MESSAGES)
      .map(({ role, content }) => ({ role, content }));

    setMessages((prev) => [...prev, userEntry]);
    setInputValue('');
    setIsSending(true);

    try {
      const response = await sendFinOpsChatMessage({
        message: trimmed,
        history: historySnapshot,
        context: selectedRecommendationId
          ? { recommendation_id: selectedRecommendationId }
          : undefined,
      });

      if (!response.reply || response.reply.trim().length === 0) {
        throw {
          code: 'SERVER_ERROR',
          status: 502,
          message: 'Backend trả về phản hồi rỗng từ Groq LLM.',
        } satisfies ApiError;
      }

      const assistantEntry: ChatEntry = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: response.reply,
        model: response.model,
        sources: response.sources,
        updatedAt: response.updated_at,
        toolCalls: response.tool_calls,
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

  const handleClear = () => {
    setMessages([]);
    setErrorMessage(null);
    setLastFailedPrompt(null);
  };

  return (
    <section
      aria-label="FinOps AI Chatbot"
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs"
    >
      <div className="flex flex-col gap-3 border-b border-[var(--color-border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              Trợ lý Hội thoại FinOps (Groq LLM qua Backend)
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Hỏi đáp chi phí, tài nguyên nhàn rỗi và khuyến nghị dựa trên dữ liệu Backend thực tế.
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Xóa hội thoại
          </button>
        )}
      </div>

      {/* Suggested Questions */}
      <div className="mt-4">
        <p className="text-xs font-medium text-[var(--color-text-muted)]">Câu hỏi gợi ý:</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {SUGGESTED_FINOPS_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={isSending}
              onClick={() => void dispatchMessage(q)}
              className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 px-3 py-1 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--color-primary)] disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Message History */}
      <div className="mt-4 max-h-96 min-h-[180px] space-y-3 overflow-y-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
        {messages.length === 0 ? (
          <div className="py-8 text-center text-xs text-[var(--color-text-muted)]">
            Chưa có hội thoại nào. Chọn một câu hỏi gợi ý hoặc nhập câu hỏi FinOps bên dưới.
          </div>
        ) : (
          messages.map((msg) => (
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
                className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[var(--color-primary)] text-white'
                    : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]'
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>
                {msg.role === 'assistant' && (msg.sources?.length || msg.model || msg.updatedAt) && (
                  <div className="mt-2 border-t border-[var(--color-border)] pt-1.5 text-[11px] text-[var(--color-text-muted)]">
                    {msg.sources && msg.sources.length > 0 && (
                      <span>Nguồn: {msg.sources.join(', ')} </span>
                    )}
                    {msg.model && <span>• Model: {msg.model} </span>}
                    {msg.updatedAt && <span>• Cập nhật: {msg.updatedAt}</span>}
                  </div>
                )}
              </div>

              {msg.role === 'user' && (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))
        )}

        {isSending && (
          <div className="flex items-center gap-2 text-xs text-[var(--color-text-secondary)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--color-primary)]" />
            <span>Đang truy vấn dữ liệu FinOps và tạo câu trả lời...</span>
          </div>
        )}
      </div>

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
              onClick={() => void dispatchMessage(lastFailedPrompt)}
              className="inline-flex shrink-0 items-center gap-1 self-start rounded-md border border-red-300 bg-white px-2.5 py-1 font-medium text-[var(--color-danger)] hover:bg-red-50"
            >
              <RefreshCw className="h-3 w-3" />
              Thử lại
            </button>
          )}
        </div>
      )}

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          disabled={isSending}
          placeholder="Đặt câu hỏi về chi phí Cloud, SaaS, máy chủ nhàn rỗi..."
          aria-label="Nhập câu hỏi FinOps"
          className="flex-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)] disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isSending || inputValue.trim().length === 0}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          Gửi
        </button>
      </form>
    </section>
  );
}
