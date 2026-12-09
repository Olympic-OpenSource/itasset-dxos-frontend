// SPDX-License-Identifier: Apache-2.0
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchAuditTrail, verifyAuditChain } from '../../api/processAudit';
import type { ApiError, AuditEventItem, AuditVerifyResponse } from '../../api/types';

function shortenHash(hash: string): string {
  if (!hash) return '—';
  if (hash.length <= 16) return hash;
  return `${hash.slice(0, 8)}...${hash.slice(-6)}`;
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('vi-VN');
}

export function AuditLedger() {
  const [events, setEvents] = useState<AuditEventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const [isVerifying, setIsVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<AuditVerifyResponse | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [selectedEvent, setSelectedEvent] = useState<AuditEventItem | null>(null);

  const loadAuditTrail = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchAuditTrail();
      setEvents(data);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setError({
        code: apiErr?.code ?? 'UNKNOWN',
        status: apiErr?.status ?? null,
        message: apiErr?.message ?? 'Không thể tải nhật ký sổ cái kiểm toán.',
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAuditTrail();
  }, [loadAuditTrail]);

  const handleVerifyChain = async () => {
    setIsVerifying(true);
    setVerifyResult(null);
    setVerifyError(null);
    try {
      const result = await verifyAuditChain();
      setVerifyResult(result);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setVerifyError(
        apiErr?.message ?? 'Không thể xác minh chuỗi băm SHA-256. Vui lòng thử lại.',
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const uniqueActions = useMemo(
    () => Array.from(new Set(events.map((e) => e.action))).sort(),
    [events],
  );

  const filteredEvents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return events.filter((ev) => {
      const matchesAction = actionFilter === 'ALL' || ev.action === actionFilter;
      const matchesQuery =
        q.length === 0 ||
        ev.actor_username.toLowerCase().includes(q) ||
        ev.action.toLowerCase().includes(q) ||
        ev.entity_type.toLowerCase().includes(q) ||
        ev.entity_id.toLowerCase().includes(q) ||
        ev.current_hash.toLowerCase().includes(q);
      return matchesAction && matchesQuery;
    });
  }, [events, searchTerm, actionFilter]);

  return (
    <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-xs">
      <div className="flex flex-col gap-4 border-b border-[var(--color-border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            Sổ cái Kiểm toán Bất biến (Audit Ledger SHA-256)
          </h2>
          <p className="mt-0.5 text-sm text-[var(--color-text-secondary)]">
            Nhật ký các sự kiện cấp phát, phê duyệt, thu hồi và Offboarding được móc xích SHA-256.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isVerifying}
            onClick={() => void handleVerifyChain()}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[var(--color-primary)] px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
          >
            {isVerifying ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            Xác minh chuỗi băm toàn vẹn
          </button>

          <button
            type="button"
            onClick={() => void loadAuditTrail()}
            disabled={isLoading}
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            Tải lại
          </button>
        </div>
      </div>

      {/* Verification Result Banners */}
      {verifyResult && verifyResult.valid === true && (
        <div
          role="status"
          className="mt-4 flex items-start gap-3 rounded-lg border border-emerald-200 bg-[var(--color-success-soft)] p-4 text-sm text-[var(--color-success)]"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">Hợp lệ 100% (Verified)</p>
            <p className="mt-0.5 text-xs">
              {verifyResult.message ||
                `Chuỗi băm SHA-256 toàn vẹn (${verifyResult.total_records} bản ghi khớp).`}
            </p>
          </div>
        </div>
      )}

      {verifyResult && verifyResult.valid === false && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-lg border-2 border-[var(--color-danger)] bg-[var(--color-danger-soft)] p-4 text-sm text-[var(--color-danger)]"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">Cảnh báo: Chuỗi băm SHA-256 không hợp lệ</p>
            <p className="mt-0.5 text-xs">
              {verifyResult.message || 'Phát hiện sai lệch dữ liệu trong sổ cái kiểm toán.'}
              {verifyResult.broken_ids && verifyResult.broken_ids.length > 0
                ? ` (Bản ghi lỗi: ${verifyResult.broken_ids.join(', ')})`
                : ''}
            </p>
          </div>
        </div>
      )}

      {verifyError && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-[var(--color-danger-soft)] p-3 text-xs font-medium text-[var(--color-danger)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{verifyError}</span>
        </div>
      )}

      {/* Search and Filter */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo actor, entity, hash..."
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] py-2 pl-9 pr-3 text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
          />
        </div>

        <select
          aria-label="Lọc theo loại sự kiện"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)]"
        >
          <option value="ALL">Tất cả sự kiện</option>
          {uniqueActions.map((action) => (
            <option key={action} value={action}>
              {action}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="mt-5">
        {isLoading && (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-[var(--color-text-secondary)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--color-primary)]" />
            <span>Đang tải nhật ký kiểm toán...</span>
          </div>
        )}

        {!isLoading && error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-[var(--color-danger-soft)] p-4 text-sm text-[var(--color-danger)]"
          >
            <p className="font-semibold">
              Không thể tải sổ cái kiểm toán {error.status ? `(HTTP ${error.status})` : ''}
            </p>
            <p className="mt-1 text-xs">{error.message}</p>
            <button
              type="button"
              onClick={() => void loadAuditTrail()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium text-[var(--color-danger)] hover:bg-red-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Thử lại
            </button>
          </div>
        )}

        {!isLoading && !error && filteredEvents.length === 0 && (
          <div className="rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 px-6 py-10 text-center text-sm text-[var(--color-text-secondary)]">
            Không có bản ghi kiểm toán nào.
          </div>
        )}

        {!isLoading && !error && filteredEvents.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                  <th className="py-3 pr-4">Thời gian</th>
                  <th className="py-3 pr-4">Actor</th>
                  <th className="py-3 pr-4">Hành động</th>
                  <th className="py-3 pr-4">Đối tượng</th>
                  <th className="py-3 pr-4">SHA-256 Hash</th>
                  <th className="py-3 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {filteredEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-[var(--color-surface-muted)]/40">
                    <td className="py-3 pr-4 text-xs text-[var(--color-text-secondary)]">
                      {formatDateTime(ev.created_at)}
                    </td>
                    <td className="py-3 pr-4 text-xs font-medium text-[var(--color-text)]">
                      {ev.actor_username}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-[var(--color-primary)]">
                      {ev.action}
                    </td>
                    <td className="py-3 pr-4 text-xs text-[var(--color-text-secondary)]">
                      {ev.entity_type}: {ev.entity_id}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-[var(--color-text-muted)]">
                      {shortenHash(ev.current_hash)}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedEvent(ev)}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Xem
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Audit Event Detail Modal */}
      {selectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-lg">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 id="audit-detail-title" className="text-base font-semibold text-[var(--color-text)]">
                Chi tiết sự kiện kiểm toán
              </h3>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="rounded-md p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)]"
                aria-label="Đóng chi tiết sự kiện"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="mt-4 space-y-2.5 text-xs">
              <div>
                <dt className="font-medium text-[var(--color-text-muted)]">Current Hash (SHA-256)</dt>
                <dd className="mt-0.5 break-all rounded bg-[var(--color-surface-muted)] p-2 font-mono text-[var(--color-text)]">
                  {selectedEvent.current_hash}
                </dd>
              </div>
              {selectedEvent.prev_hash && (
                <div>
                  <dt className="font-medium text-[var(--color-text-muted)]">Previous Hash</dt>
                  <dd className="mt-0.5 break-all rounded bg-[var(--color-surface-muted)] p-2 font-mono text-[var(--color-text)]">
                    {selectedEvent.prev_hash}
                  </dd>
                </div>
              )}
              {selectedEvent.payload && (
                <div>
                  <dt className="font-medium text-[var(--color-text-muted)]">Payload</dt>
                  <dd className="mt-0.5 overflow-x-auto rounded bg-[var(--color-surface-muted)] p-2 font-mono text-[var(--color-text)]">
                    {JSON.stringify(selectedEvent.payload, null, 2)}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      )}
    </section>
  );
}
