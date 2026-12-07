// SPDX-License-Identifier: Apache-2.0
import { RefreshCw, ShieldAlert, X } from 'lucide-react';
import type { PokaYokeViolation } from '../../api/types';

interface PokaYokeAlertModalProps {
  isOpen: boolean;
  violations: PokaYokeViolation[];
  onClose: () => void;
  onRetryValidate: () => void;
}

export function PokaYokeAlertModal({
  isOpen,
  violations,
  onClose,
  onRetryValidate,
}: PokaYokeAlertModalProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="poka-yoke-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-red-200 bg-[var(--color-surface)] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-red-200 bg-[var(--color-danger-soft)] px-6 py-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-100 text-[var(--color-danger)]">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h3
                id="poka-yoke-modal-title"
                className="text-base font-semibold text-[var(--color-danger)]"
              >
                Rào chắn Poka-yoke đã chặn xuất chứng từ (HTTP 422)
              </h3>
              <p className="mt-0.5 text-xs text-red-700/90">
                Phát hiện {violations.length} vi phạm quy tắc thuế / FinOps. Các nút in hóa đơn và
                xuất PDF đã bị khóa cho tới khi toàn bộ lỗi được khắc phục.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại cảnh báo Poka-yoke"
            className="rounded-lg p-1.5 text-red-700 transition-colors hover:bg-red-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Violations list */}
        <div className="max-h-[55vh] space-y-3 overflow-y-auto px-6 py-5">
          {violations.map((item, index) => (
            <div
              key={`${item.code}-${item.field_or_asset}-${index}`}
              className="rounded-xl border border-red-200/80 bg-red-50/40 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                    {item.severity}
                  </span>
                  <span className="font-mono text-xs font-semibold text-red-800">{item.code}</span>
                </div>
                <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-xs font-bold text-[var(--color-text)]">
                  {item.field_or_asset}
                </span>
              </div>

              <p className="mt-2 text-sm font-medium text-[var(--color-text)]">{item.message}</p>

              <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                <span className="font-semibold text-[var(--color-text)]">Hướng dẫn khắc phục: </span>
                {item.remediation}
              </p>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={onRetryValidate}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)]"
          >
            <RefreshCw className="h-4 w-4" />
            Kiểm tra lại sau khi khắc phục
          </button>
        </div>
      </div>
    </div>
  );
}
