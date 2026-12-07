// SPDX-License-Identifier: Apache-2.0
import { ShieldAlert, X } from 'lucide-react';
import { useEffect } from 'react';
import type { PokaYokeFailure } from '../../api/invoices';

interface PokaYokeAlertModalProps {
  failure: PokaYokeFailure | null;
  onClose: () => void;
}

export function PokaYokeAlertModal({ failure, onClose }: PokaYokeAlertModalProps) {
  useEffect(() => {
    if (!failure) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [failure, onClose]);

  if (!failure) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="poka-yoke-alert-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-lg">
        <div className="flex items-start gap-3 border-b border-[var(--color-border)] p-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-danger-soft)] text-[var(--color-danger)]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 id="poka-yoke-alert-title" className="text-base font-semibold text-[var(--color-text)]">
              Poka-yoke chặn xuất chứng từ
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">
              {failure.message}. Khắc phục {failure.violations.length} vi phạm dưới đây rồi kiểm tra
              lại; nút xuất XML/PDF sẽ mở khi dữ liệu đạt chuẩn.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cảnh báo Poka-yoke"
            className="rounded-lg p-1.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="space-y-3 overflow-y-auto p-5" aria-label="Danh sách vi phạm Poka-yoke">
          {failure.violations.map((violation, index) => (
            <li
              key={`${violation.code}-${violation.field_or_asset}-${index}`}
              className="rounded-lg border border-[var(--color-border)] p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    violation.severity === 'WARNING'
                      ? 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]'
                      : 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                  }`}
                >
                  {violation.severity}
                </span>
                <code className="text-xs font-semibold text-[var(--color-text)]">{violation.code}</code>
                {violation.field_or_asset && (
                  <span className="font-mono text-xs text-[var(--color-text-secondary)]">
                    · {violation.field_or_asset}
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-sm text-[var(--color-text)]">{violation.message}</p>
              {violation.remediation && (
                <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                  <span className="font-semibold">Cách khắc phục:</span> {violation.remediation}
                </p>
              )}
            </li>
          ))}
        </ul>

        <div className="flex justify-end border-t border-[var(--color-border)] p-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}
