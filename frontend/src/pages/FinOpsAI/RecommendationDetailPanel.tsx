// SPDX-License-Identifier: Apache-2.0
import { MessageSquare, Shield, Zap } from 'lucide-react';
import type { FinOpsRecommendationItem } from '../../api/types';
import {
  extractPolicyCitation,
  formatFinOpsTimestamp,
  formatRationaleDisplay,
  formatTypeLabel,
  getPriorityBadge,
  getSuggestedActionText,
} from './finopsHelpers';

interface RecommendationDetailPanelProps {
  item: FinOpsRecommendationItem | null;
  canExecute: boolean;
  executingId: string | null;
  onRequestReclaim: (item: FinOpsRecommendationItem) => void;
  onAskAssistant?: (item: FinOpsRecommendationItem) => void;
}

export function RecommendationDetailPanel({
  item,
  canExecute,
  executingId,
  onRequestReclaim,
  onAskAssistant,
}: RecommendationDetailPanelProps) {
  if (!item) {
    return (
      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs lg:col-span-5">
        <h3 className="border-b border-[var(--color-border)] pb-3 text-sm font-semibold text-[var(--color-text)]">
          Chi tiết khuyến nghị &amp; Thu hồi
        </h3>
        <p className="py-12 text-center text-xs text-[var(--color-text-muted)]">
          Chọn một khuyến nghị từ danh sách để xem Summary, Impact, Evidence và thực hiện hành động.
        </p>
      </section>
    );
  }

  const priority = getPriorityBadge(item);
  const extractedPolicy = extractPolicyCitation(item.rationale);
  const isOpen = item.status.toUpperCase() === 'OPEN';
  const suggestedAction = getSuggestedActionText(item.recommendation_type);

  return (
    <section
      aria-label="Chi tiết khuyến nghị FinOps"
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs lg:col-span-5"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
        <h3 className="text-sm font-semibold text-[var(--color-text)]">
          Chi tiết khuyến nghị &amp; Thu hồi
        </h3>
        <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${priority.className}`}>
          {priority.label}
        </span>
      </div>

      <div className="mt-4 space-y-4 text-xs">
        {/* 1. Summary */}
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
            Summary
          </p>
          <p className="mt-1 text-sm font-semibold text-[var(--color-text)]">
            {formatTypeLabel(item.recommendation_type)}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--color-text-secondary)]">
            <span>
              Trạng thái: <strong className="text-[var(--color-text)]">{item.status}</strong>
            </span>
            <span>•</span>
            <span>
              ID: <code className="font-mono">{item.id.slice(0, 8)}</code>
            </span>
          </div>
        </div>

        {/* 2. Impact */}
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
            Impact
          </p>
          <dl className="space-y-2 rounded-lg border border-[var(--color-border)] p-3">
            {item.asset_tag && (
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--color-text-muted)]">Mã tài sản</dt>
                <dd className="font-mono font-semibold text-[var(--color-text)]">
                  {item.asset_tag}
                </dd>
              </div>
            )}
            {item.asset_name && (
              <div className="flex justify-between gap-3">
                <dt className="text-[var(--color-text-muted)]">Tên tài nguyên</dt>
                <dd className="text-right font-medium text-[var(--color-text)]">
                  {item.asset_name}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--color-text-muted)]">Asset ID</dt>
              <dd className="font-mono text-[var(--color-text)]">{item.asset_id ?? '—'}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--color-text-muted)]">Chi phí hiện tại</dt>
              <dd className="font-medium text-[var(--color-text)]">
                ${Number(item.current_monthly_cost).toFixed(2)}/tháng
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[var(--color-text-muted)]">Tiết kiệm ước tính</dt>
              <dd className="font-bold text-[var(--color-success)]">
                ${Number(item.estimated_monthly_savings).toFixed(2)}/tháng
              </dd>
            </div>
          </dl>
        </div>

        {/* 3. Evidence */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
            Evidence
          </p>
          <div className="rounded-lg bg-[var(--color-surface-muted)] p-3 leading-relaxed text-[var(--color-text)]">
            <p className="font-medium text-[var(--color-text-muted)]">Lý do &amp; Bằng chứng AI</p>
            <p className="mt-1">{formatRationaleDisplay(item.rationale)}</p>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-[var(--color-border)] pt-2 text-[11px] text-[var(--color-text-muted)]">
              {item.ai_model && <span>Mô hình: {item.ai_model}</span>}
              {item.created_at && <span>Phân tích: {formatFinOpsTimestamp(item.created_at)}</span>}
              {item.resolved_at && <span>Hoàn tất: {formatFinOpsTimestamp(item.resolved_at)}</span>}
            </div>
          </div>

          <div className="rounded-lg border border-[var(--color-border)] bg-slate-50 p-3">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--color-text)]">
              <Shield className="h-3.5 w-3.5 text-[var(--color-primary)]" />
              <span>Tham chiếu quy chế &amp; ISO 27001</span>
            </div>
            <p className="mt-1 leading-relaxed text-[var(--color-text-secondary)]">
              {extractedPolicy
                ? extractedPolicy
                : 'Không tìm thấy căn cứ phù hợp trong kho tài liệu hiện có (hoặc chưa kèm trích dẫn RAG từ Backend).'}
            </p>
          </div>
        </div>

        {/* 4. Suggested Action */}
        <div className="space-y-2.5 border-t border-[var(--color-border)] pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
            Suggested Action
          </p>
          <p className="leading-relaxed text-[var(--color-text-secondary)]">{suggestedAction}</p>

          {onAskAssistant && (
            <button
              type="button"
              onClick={() => onAskAssistant(item)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Hỏi FinOps Assistant về đề xuất này
            </button>
          )}

          {canExecute && isOpen && (
            <button
              type="button"
              disabled={executingId === item.id}
              onClick={() => onRequestReclaim(item)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-danger)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-50"
            >
              <Zap className="h-4 w-4" />
              Thực thi thu hồi 1 chạm
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
