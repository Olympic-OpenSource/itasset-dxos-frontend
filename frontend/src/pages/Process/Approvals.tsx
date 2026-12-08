// SPDX-License-Identifier: Apache-2.0
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchApprovalRequests,
  fetchEmployees,
  submitRequestDecision,
} from '../../api/processAudit';
import type { ApiError, EmployeeItem, ResourceRequestItem } from '../../api/types';
import { hasAnyRole } from '../../auth/permissions';
import { useAuth } from '../../auth/useAuth';

function formatSpecs(specs: ResourceRequestItem['requested_specs']): string {
  if (!specs) return '—';
  const parts: string[] = [];
  if (typeof specs.asset_name === 'string') parts.push(specs.asset_name);
  if (typeof specs.cpu === 'number') parts.push(`${specs.cpu} vCPU`);
  if (typeof specs.memory_mb === 'number') parts.push(`${specs.memory_mb} MB RAM`);
  return parts.length > 0 ? parts.join(' • ') : JSON.stringify(specs);
}

function getStatusBadge(status: string): { label: string; className: string } {
  const upper = status.toUpperCase();
  switch (upper) {
    case 'PENDING':
      return {
        label: 'Chờ phê duyệt',
        className: 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-amber-200',
      };
    case 'APPROVED':
      return {
        label: 'Đã duyệt',
        className: 'bg-blue-50 text-blue-700 border-blue-200',
      };
    case 'PROVISIONED':
      return {
        label: 'Đã cấp phát',
        className: 'bg-[var(--color-success-soft)] text-[var(--color-success)] border-emerald-200',
      };
    case 'REJECTED':
    case 'REVOKED':
      return {
        label: upper === 'REJECTED' ? 'Từ chối' : 'Đã thu hồi',
        className: 'bg-[var(--color-danger-soft)] text-[var(--color-danger)] border-red-200',
      };
    default:
      return { label: status, className: 'bg-slate-100 text-slate-700 border-slate-200' };
  }
}

export function Approvals() {
  const { roles } = useAuth();
  const canApprove = hasAnyRole(roles, ['Lead', 'IT_Admin']);

  const [requests, setRequests] = useState<ResourceRequestItem[]>([]);
  const [employeesById, setEmployeesById] = useState<Record<string, EmployeeItem>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');

  const [selectedRequest, setSelectedRequest] = useState<ResourceRequestItem | null>(null);
  const [approveTarget, setApproveTarget] = useState<ResourceRequestItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ResourceRequestItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectReasonError, setRejectReasonError] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [data, users] = await Promise.all([
        fetchApprovalRequests(),
        Promise.resolve(fetchEmployees())
          .then((list) => (Array.isArray(list) ? list : []))
          .catch(() => [] as EmployeeItem[]),
      ]);
      setRequests(data);
      const map: Record<string, EmployeeItem> = {};
      for (const emp of users) {
        if (emp?.id) {
          map[emp.id] = emp;
        }
      }
      setEmployeesById(map);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setError({
        code: apiErr?.code ?? 'UNKNOWN',
        status: apiErr?.status ?? null,
        message: apiErr?.message ?? 'Không thể tải danh sách yêu cầu phê duyệt.',
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const resolveRequester = useCallback(
    (req: ResourceRequestItem): { name: string; subtext: string | null } => {
      const emp = req.requester_id ? employeesById[req.requester_id] : undefined;
      const displayName =
        req.requester_name?.trim() ||
        emp?.full_name?.trim() ||
        emp?.username?.trim() ||
        req.requester_id ||
        '—';
      const dept = req.department?.trim() || emp?.department_name?.trim() || null;
      const usernameTag =
        emp?.username && emp.username !== displayName ? `@${emp.username}` : null;
      const subParts = [usernameTag, dept].filter(Boolean);
      return {
        name: displayName,
        subtext: subParts.length > 0 ? subParts.join(' • ') : null,
      };
    },
    [employeesById],
  );

  const filteredRequests = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return requests.filter((req) => {
      const requester = resolveRequester(req);
      const matchesStatus =
        statusFilter === 'ALL' || req.status.toUpperCase() === statusFilter.toUpperCase();
      const matchesType =
        typeFilter === 'ALL' || req.request_type.toLowerCase().includes(typeFilter);
      const matchesQuery =
        q.length === 0 ||
        req.id.toLowerCase().includes(q) ||
        requester.name.toLowerCase().includes(q) ||
        (requester.subtext ?? '').toLowerCase().includes(q) ||
        (req.requester_id ?? '').toLowerCase().includes(q) ||
        (req.justification ?? '').toLowerCase().includes(q);
      return matchesStatus && matchesType && matchesQuery;
    });
  }, [requests, searchTerm, statusFilter, typeFilter, resolveRequester]);

  const handleConfirmApprove = async () => {
    if (!approveTarget || !canApprove) return;
    setActionError(null);
    setActionSuccess(null);
    setSubmittingId(approveTarget.id);
    try {
      const updated = await submitRequestDecision(approveTarget.id, { action: 'APPROVE' });
      setRequests((prev) =>
        prev.map((r) => (r.id === approveTarget.id ? { ...r, ...updated } : r)),
      );
      setActionSuccess(
        `Đã phê duyệt yêu cầu ${approveTarget.id} (Trạng thái: ${updated.status}).`,
      );
      setApproveTarget(null);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setActionError(apiErr?.message ?? 'Không thể phê duyệt yêu cầu.');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget || !canApprove) return;
    if (rejectReason.trim().length < 3) {
      setRejectReasonError('Vui lòng nhập lý do từ chối (tối thiểu 3 ký tự).');
      return;
    }

    setActionError(null);
    setActionSuccess(null);
    setRejectReasonError(null);
    setSubmittingId(rejectTarget.id);
    try {
      const updated = await submitRequestDecision(rejectTarget.id, {
        action: 'REJECT',
        comment: rejectReason.trim(),
      });
      setRequests((prev) =>
        prev.map((r) => (r.id === rejectTarget.id ? { ...r, ...updated } : r)),
      );
      setActionSuccess(`Đã từ chối yêu cầu ${rejectTarget.id}.`);
      setRejectTarget(null);
      setRejectReason('');
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setActionError(apiErr?.message ?? 'Không thể từ chối yêu cầu.');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-xs">
      <div className="flex flex-col gap-4 border-b border-[var(--color-border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            Trung tâm Phê duyệt (Approval Center)
          </h2>
          <p className="mt-0.5 text-sm text-[var(--color-text-secondary)]">
            Xem xét và phê duyệt các yêu cầu cấp phát Sandbox Container / SaaS License.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadRequests()}
          disabled={isLoading}
          className="inline-flex shrink-0 items-center gap-2 self-start whitespace-nowrap rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          Tải lại
        </button>
      </div>

      {/* Filters */}
      <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo mã đơn, người gửi, lý do..."
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] py-2 pl-9 pr-3 text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc theo trạng thái"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)]"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="PENDING">Chờ phê duyệt</option>
            <option value="APPROVED">Đã duyệt</option>
            <option value="PROVISIONED">Đã cấp phát</option>
            <option value="REJECTED">Từ chối</option>
          </select>

          <select
            aria-label="Lọc theo loại tài nguyên"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-text)]"
          >
            <option value="ALL">Tất cả tài nguyên</option>
            <option value="sandbox">Sandbox Container</option>
            <option value="saas">SaaS License</option>
          </select>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-[var(--color-danger-soft)] p-3 text-xs font-medium text-[var(--color-danger)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-[var(--color-success-soft)] p-3 text-xs font-medium text-[var(--color-success)]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Table */}
      <div className="mt-5">
        {isLoading && (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-[var(--color-text-secondary)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--color-primary)]" />
            <span>Đang tải danh sách yêu cầu...</span>
          </div>
        )}

        {!isLoading && error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-[var(--color-danger-soft)] p-4 text-sm text-[var(--color-danger)]"
          >
            <p className="font-semibold">
              Không thể tải yêu cầu phê duyệt {error.status ? `(HTTP ${error.status})` : ''}
            </p>
            <p className="mt-1 text-xs">{error.message}</p>
            <button
              type="button"
              onClick={() => void loadRequests()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium text-[var(--color-danger)] hover:bg-red-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Thử lại
            </button>
          </div>
        )}

        {!isLoading && !error && filteredRequests.length === 0 && (
          <div className="rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 px-6 py-10 text-center">
            <p className="text-sm font-medium text-[var(--color-text)]">
              Không có yêu cầu nào phù hợp
            </p>
          </div>
        )}

        {!isLoading && !error && filteredRequests.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                  <th className="py-3 pr-4">Mã đơn</th>
                  <th className="py-3 pr-4">Người gửi</th>
                  <th className="py-3 pr-4">Tài nguyên &amp; Cấu hình</th>
                  <th className="py-3 pr-4">Thời hạn</th>
                  <th className="py-3 pr-4">Chi phí dự kiến</th>
                  <th className="py-3 pr-4">Trạng thái</th>
                  <th className="py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {filteredRequests.map((req) => {
                  const badge = getStatusBadge(req.status);
                  const isPending = req.status.toUpperCase() === 'PENDING';
                  const isBusy = submittingId === req.id;
                  const ttlDays = req.requested_specs?.ttl_days;
                  const estCost = req.requested_specs?.estimated_monthly_cost;

                  const requester = resolveRequester(req);

                  return (
                    <tr key={req.id} className="hover:bg-[var(--color-surface-muted)]/40">
                      <td className="py-3.5 pr-4 font-mono text-xs font-semibold text-[var(--color-text)]">
                        {req.id.slice(0, 12)}
                      </td>
                      <td className="py-3.5 pr-4">
                        <p className="font-medium text-[var(--color-text)]">{requester.name}</p>
                        {requester.subtext && (
                          <p className="text-xs text-[var(--color-text-muted)]">
                            {requester.subtext}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 pr-4">
                        <p className="text-xs font-semibold text-[var(--color-text)]">
                          {req.request_type}
                        </p>
                        <p className="font-mono text-xs text-[var(--color-text-secondary)]">
                          {formatSpecs(req.requested_specs)}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-[var(--color-text-secondary)]">
                        {typeof ttlDays === 'number' ? `${ttlDays} ngày` : '—'}
                      </td>
                      <td className="py-3.5 pr-4 text-xs font-medium text-[var(--color-text)]">
                        {typeof estCost === 'number' ? `$${estCost}/tháng` : '—'}
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedRequest(req)}
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Chi tiết
                          </button>

                          {canApprove && isPending && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setApproveTarget(req)}
                                className="inline-flex items-center gap-1 rounded-md bg-[var(--color-success)] px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setRejectTarget(req);
                                  setRejectReason('');
                                  setRejectReasonError(null);
                                }}
                                className="inline-flex items-center gap-1 rounded-md bg-[var(--color-danger)] px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                              >
                                <X className="h-3.5 w-3.5" />
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Request Detail Modal */}
      {selectedRequest && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="request-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-lg">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 id="request-detail-title" className="text-base font-semibold text-[var(--color-text)]">
                Chi tiết yêu cầu {selectedRequest.id}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="rounded-md p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)]"
                aria-label="Đóng chi tiết"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--color-text-muted)]">Người yêu cầu</dt>
                <dd className="text-right font-medium text-[var(--color-text)]">
                  <span>{resolveRequester(selectedRequest).name}</span>
                  {resolveRequester(selectedRequest).subtext && (
                    <span className="block text-xs font-normal text-[var(--color-text-muted)]">
                      {resolveRequester(selectedRequest).subtext}
                    </span>
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-[var(--color-text-muted)]">Cấu hình</dt>
                <dd className="font-mono text-xs text-[var(--color-text)]">
                  {formatSpecs(selectedRequest.requested_specs)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--color-text-muted)]">Lý do nghiệp vụ</dt>
                <dd className="mt-1 rounded-lg bg-[var(--color-surface-muted)] p-3 text-xs text-[var(--color-text)]">
                  {selectedRequest.justification || '—'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Approve Confirmation Dialog */}
      {approveTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="approve-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-lg">
            <h3 id="approve-dialog-title" className="text-base font-semibold text-[var(--color-text)]">
              Xác nhận phê duyệt yêu cầu {approveTarget.id}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
              Sau khi phê duyệt, Backend sẽ ghi nhận vào sổ cái SHA-256 và phát sự kiện tới n8n / Provisioner.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={submittingId === approveTarget.id}
                onClick={() => setApproveTarget(null)}
                className="rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={submittingId === approveTarget.id}
                onClick={() => void handleConfirmApprove()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-success)] px-4 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {submittingId === approveTarget.id && <Loader2 className="h-4 w-4 animate-spin" />}
                Xác nhận Approve
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-lg">
            <h3 id="reject-dialog-title" className="text-base font-semibold text-[var(--color-text)]">
              Từ chối yêu cầu {rejectTarget.id}
            </h3>
            <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
              Vui lòng nhập lý do từ chối để thông báo lại cho nhân sự.
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Nhập lý do từ chối..."
              className="mt-3 w-full rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm text-[var(--color-text)] focus:border-[var(--color-danger)] focus:outline-none"
            />
            {rejectReasonError && (
              <p className="mt-1 text-xs text-[var(--color-danger)]">{rejectReasonError}</p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={submittingId === rejectTarget.id}
                onClick={() => void handleConfirmReject()}
                className="rounded-lg bg-[var(--color-danger)] px-4 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                Xác nhận Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
