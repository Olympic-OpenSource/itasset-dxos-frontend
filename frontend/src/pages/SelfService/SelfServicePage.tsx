// SPDX-License-Identifier: Apache-2.0
import { Clock, RefreshCw } from 'lucide-react';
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

  const handleRequestCreated = (created: ResourceRequestItem) => {
    setRequests((prev) => [created, ...prev]);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        spaceTag="[H] SELF-SERVICE"
        title="Cổng Cá nhân"
        description="Theo dõi tài sản CNTT đang nắm giữ, gửi yêu cầu cấp phát Sandbox / SaaS và xem lịch sử đơn."
      />

      <MyAssets />

      <div className="grid gap-6 xl:grid-cols-12 xl:items-start">
        {/* Request History */}
        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-xs xl:col-span-7">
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

        <div className="xl:col-span-5">
          <RequestForm onRequestCreated={handleRequestCreated} />
        </div>
      </div>
    </div>
  );
}
