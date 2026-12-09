// SPDX-License-Identifier: Apache-2.0
import { Clock, Plus, RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { fetchMyRequests } from '../../api/selfService';
import type { ApiError, ResourceRequestItem } from '../../api/types';
import { PageHeader } from '../../components/common/PageHeader';
import { MyAssets } from './MyAssets';
import { RequestForm } from './RequestForm';

function getRequestStatusLabel(status: string): { label: string; className: string } {
  const upper = status.toUpperCase();
  switch (upper) {
    case 'PENDING':
      return {
        label: 'Chờ phê duyệt (Pending)',
        className: 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-amber-200',
      };
    case 'APPROVED':
      return {
        label: 'Đã duyệt (Approved)',
        className: 'bg-blue-50 text-blue-700 border-blue-200',
      };
    case 'PROVISIONED':
      return {
        label: 'Đã cấp phát (Provisioned)',
        className: 'bg-[var(--color-success-soft)] text-[var(--color-success)] border-emerald-200',
      };
    case 'REJECTED':
    case 'REVOKED':
      return {
        label: upper === 'REJECTED' ? 'Từ chối (Rejected)' : 'Đã thu hồi (Revoked)',
        className: 'bg-[var(--color-danger-soft)] text-[var(--color-danger)] border-red-200',
      };
    default:
      return {
        label: status,
        className: 'bg-slate-100 text-slate-700 border-slate-200',
      };
  }
}

export function SelfServicePage() {
  const [requests, setRequests] = useState<ResourceRequestItem[]>([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);
  const [requestsError, setRequestsError] = useState<ApiError | null>(null);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);

  const loadRequests = useCallback(async () => {
    setIsLoadingRequests(true);
    setRequestsError(null);
    try {
      const data = await fetchMyRequests();
      setRequests(data);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setRequestsError({
        code: apiErr?.code ?? 'UNKNOWN',
        status: apiErr?.status ?? null,
        message: apiErr?.message ?? 'Không thể tải lịch sử yêu cầu.',
      });
    } finally {
      setIsLoadingRequests(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    if (!isRequestModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsRequestModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRequestModalOpen]);

  const handleRequestCreated = (created: ResourceRequestItem) => {
    setRequests((prev) => [created, ...prev]);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        spaceTag="[H] SELF-SERVICE"
        title="Cổng Cá nhân"
        description="Theo dõi tài sản CNTT đang nắm giữ, gửi yêu cầu cấp phát Sandbox / SaaS và xem lịch sử đơn."
        actions={
          <button
            type="button"
            onClick={() => setIsRequestModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[var(--color-primary-hover)]"
          >
            <Plus className="h-4 w-4" />
            Xin cấp tài nguyên
          </button>
        }
      />

      <MyAssets onRenewCreated={() => void loadRequests()} />

      {/* Request History */}
      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-xs">
        <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              Lịch sử yêu cầu của tôi
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
              Theo dõi trạng thái thực tế của các đơn xin cấp tài nguyên (Pending → Approved → Provisioned → Revoked).
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadRequests()}
            disabled={isLoadingRequests}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoadingRequests ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        </div>

        <div className="mt-4">
          {isLoadingRequests && (
            <p className="py-6 text-center text-xs text-[var(--color-text-secondary)]">
              Đang tải lịch sử yêu cầu...
            </p>
          )}

          {!isLoadingRequests && requestsError && (
            <p className="rounded-lg bg-[var(--color-danger-soft)] p-3 text-xs text-[var(--color-danger)]">
              {requestsError.message}
            </p>
          )}

          {!isLoadingRequests && !requestsError && requests.length === 0 && (
            <p className="py-6 text-center text-xs text-[var(--color-text-muted)]">
              Chưa có yêu cầu nào được ghi nhận.
            </p>
          )}

          {!isLoadingRequests && !requestsError && requests.length > 0 && (
            <ul
              data-testid="request-history-scroll"
              className="max-h-[380px] divide-y divide-[var(--color-border)] overflow-y-auto pr-1"
            >
              {requests.map((req) => {
                const statusBadge = getRequestStatusLabel(req.status);
                const ttlDays = req.requested_specs?.ttl_days;
                const shortId = req.id.length > 12 ? `${req.id.slice(0, 8)}…` : req.id;
                return (
                  <li key={req.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-[var(--color-text)]">
                          {req.requested_specs?.asset_name || req.request_type}
                        </span>
                        <span
                          className="font-mono text-[11px] text-[var(--color-text-muted)]"
                          title={req.id}
                        >
                          #{shortId}
                        </span>
                      </div>
                      {req.justification && (
                        <p className="mt-1 truncate text-xs text-[var(--color-text-secondary)]">
                          {req.justification}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      {typeof ttlDays === 'number' && (
                        <span className="inline-flex items-center gap-1 text-xs text-[var(--color-text-muted)]">
                          <Clock className="h-3.5 w-3.5" />
                          {ttlDays} ngày
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${statusBadge.className}`}
                      >
                        {statusBadge.label}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {isRequestModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xin cấp tài nguyên"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsRequestModalOpen(false);
            }
          }}
        >
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-[var(--color-surface)] shadow-xl">
            <button
              type="button"
              onClick={() => setIsRequestModalOpen(false)}
              aria-label="Đóng biểu mẫu xin cấp tài nguyên"
              className="absolute right-4 top-4 z-10 rounded-lg p-1.5 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]"
            >
              <X className="h-4 w-4" />
            </button>
            <RequestForm
              onRequestCreated={handleRequestCreated}
              onClose={() => setIsRequestModalOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
