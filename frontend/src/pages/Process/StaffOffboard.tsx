// SPDX-License-Identifier: Apache-2.0
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  UserX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchEmployees, offboardEmployee } from '../../api/processAudit';
import type { ApiError, EmployeeItem, OffboardEmployeeResponse } from '../../api/types';
import { hasAnyRole } from '../../auth/permissions';
import { useAuth } from '../../auth/useAuth';

export function StaffOffboard() {
  const { roles, user } = useAuth();
  const canOffboard = hasAnyRole(roles, ['IT_Admin']);

  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [offboardResult, setOffboardResult] = useState<OffboardEmployeeResponse | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [detailTarget, setDetailTarget] = useState<EmployeeItem | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<EmployeeItem | null>(null);
  const [offboardReason, setOffboardReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadEmployees = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchEmployees();
      setEmployees(data);
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setError({
        code: apiErr?.code ?? 'UNKNOWN',
        status: apiErr?.status ?? null,
        message: apiErr?.message ?? 'Không thể tải danh sách nhân sự.',
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  const filteredEmployees = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (emp) =>
        emp.full_name.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        (emp.username ?? '').toLowerCase().includes(q) ||
        (emp.department_name ?? '').toLowerCase().includes(q) ||
        (emp.department_code ?? '').toLowerCase().includes(q),
    );
  }, [employees, searchTerm]);

  const handleConfirmOffboard = async () => {
    if (!confirmTarget || !canOffboard) return;
    setIsSubmitting(true);
    setActionError(null);
    setOffboardResult(null);

    try {
      const result = await offboardEmployee(confirmTarget.id, {
        reason: offboardReason.trim() || 'HR Offboarding via ITAsset DX-OS Portal',
      });

      setEmployees((prev) =>
        prev.map((emp) =>
          emp.id === confirmTarget.id
            ? { ...emp, is_active: false, status: result.status || 'Offboarded' }
            : emp,
        ),
      );
      setOffboardResult(result);
      setConfirmTarget(null);
      setOffboardReason('');
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      setActionError(apiErr?.message ?? 'Không thể thực hiện Offboard nhân sự.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-xs">
      <div className="flex flex-col gap-4 border-b border-[var(--color-border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            Quản lý Nhân sự &amp; Offboarding (Kill-switch)
          </h2>
          <p className="mt-0.5 text-sm text-[var(--color-text-secondary)]">
            Theo dõi trạng thái nhân sự, tài sản đang giữ và kích hoạt thu hồi quyền truy cập khi nghỉ việc.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadEmployees()}
          disabled={isLoading}
          className="inline-flex shrink-0 items-center gap-2 self-start whitespace-nowrap rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          Tải lại
        </button>
      </div>

      {/* Search */}
      <div className="mt-4">
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo tên, email, username, phòng ban..."
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] py-2 pl-9 pr-3 text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
          />
        </div>
      </div>

      {/* Action feedback */}
      {actionError && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-[var(--color-danger-soft)] p-3 text-xs font-medium text-[var(--color-danger)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {offboardResult && (
        <div
          role="status"
          className="mt-4 rounded-lg border border-emerald-200 bg-[var(--color-success-soft)] p-4 text-xs text-[var(--color-success)]"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">
                Đã cập nhật trạng thái nhân sự: {offboardResult.status}
              </p>
              <ul className="mt-1 space-y-0.5">
                {(offboardResult.target_username || offboardResult.target_user_id || offboardResult.user_id) && (
                  <li>
                    Nhân sự:{' '}
                    <span className="font-mono font-medium">
                      {offboardResult.target_username ?? offboardResult.target_user_id ?? offboardResult.user_id}
                    </span>
                  </li>
                )}
                {offboardResult.audit_hash && (
                  <li className="break-all font-mono text-[11px]">
                    Audit SHA-256: {offboardResult.audit_hash}
                  </li>
                )}
                {typeof offboardResult.keycloak_revoked === 'boolean' && (
                  <li>
                    Phiên Keycloak:{' '}
                    {offboardResult.keycloak_revoked ? 'Đã vô hiệu hóa & thu hồi' : 'Chưa xác nhận'}
                  </li>
                )}
                {typeof offboardResult.orphaned_assets_count === 'number' && (
                  <li>Tài sản chuyển ORPHANED: {offboardResult.orphaned_assets_count}</li>
                )}
                {offboardResult.webhook?.status && (
                  <li>Webhook n8n / Chat: {offboardResult.webhook.status}</li>
                )}
                {offboardResult.message && <li>{offboardResult.message}</li>}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="mt-5">
        {isLoading && (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-[var(--color-text-secondary)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--color-primary)]" />
            <span>Đang tải danh sách nhân sự...</span>
          </div>
        )}

        {!isLoading && error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-[var(--color-danger-soft)] p-4 text-sm text-[var(--color-danger)]"
          >
            <p className="font-semibold">
              Không thể tải danh sách nhân sự {error.status ? `(HTTP ${error.status})` : ''}
            </p>
            <p className="mt-1 text-xs">{error.message}</p>
            <button
              type="button"
              onClick={() => void loadEmployees()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium text-[var(--color-danger)] hover:bg-red-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Thử lại
            </button>
          </div>
        )}

        {!isLoading && !error && filteredEmployees.length === 0 && (
          <div className="rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 px-6 py-10 text-center text-sm text-[var(--color-text-secondary)]">
            Không có nhân sự nào phù hợp.
          </div>
        )}

        {!isLoading && !error && filteredEmployees.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                  <th className="py-3 pr-4">Nhân sự</th>
                  <th className="py-3 pr-4">Phòng ban</th>
                  <th className="py-3 pr-4">Vai trò</th>
                  <th className="py-3 pr-4">Tài sản giữ</th>
                  <th className="py-3 pr-4">Trạng thái</th>
                  <th className="py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {filteredEmployees.map((emp) => {
                  const isOffboarded =
                    emp.is_active === false || emp.status?.toLowerCase() === 'offboarded';
                  const isSelf = Boolean(
                    (user?.username && emp.username && emp.username === user.username) ||
                      (user?.email && emp.email && emp.email.toLowerCase() === user.email.toLowerCase()),
                  );
                  return (
                    <tr key={emp.id} className="hover:bg-[var(--color-surface-muted)]/40">
                      <td className="py-3.5 pr-4">
                        <p className="font-medium text-[var(--color-text)]">{emp.full_name}</p>
                        <p className="text-xs text-[var(--color-text-muted)]">{emp.email}</p>
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-[var(--color-text-secondary)]">
                        {emp.department_name || emp.department_code || '—'}
                      </td>
                      <td className="py-3.5 pr-4 text-xs font-medium text-[var(--color-text)]">
                        {emp.role || '—'}
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-[var(--color-text-secondary)]">
                        {emp.active_asset_count ?? 0}
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${
                            isOffboarded
                              ? 'border-red-200 bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                              : 'border-emerald-200 bg-[var(--color-success-soft)] text-[var(--color-success)]'
                          }`}
                        >
                          {isOffboarded ? 'Offboarded' : emp.status || 'Active'}
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailTarget(emp)}
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Chi tiết
                          </button>

                          {canOffboard && !isOffboarded && !isSelf && (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmTarget(emp);
                                setOffboardReason('');
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-[var(--color-danger)] px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90"
                            >
                              <UserX className="h-3.5 w-3.5" />
                              Offboard nhân sự
                            </button>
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

      {/* Employee Detail Modal */}
      {detailTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="emp-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-lg">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h3 id="emp-detail-title" className="text-base font-semibold text-[var(--color-text)]">
                Thông tin nhân sự
              </h3>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="rounded-md p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)]"
                aria-label="Đóng thông tin nhân sự"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-[var(--color-text-muted)]">Họ tên</dt>
                <dd className="font-medium text-[var(--color-text)]">{detailTarget.full_name}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--color-text-muted)]">Email</dt>
                <dd className="text-[var(--color-text)]">{detailTarget.email}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--color-text-muted)]">Phòng ban</dt>
                <dd className="text-[var(--color-text)]">
                  {detailTarget.department_name || detailTarget.department_code || '—'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--color-text-muted)]">Trạng thái</dt>
                <dd className="font-semibold text-[var(--color-text)]">
                  {detailTarget.is_active === false ||
                  detailTarget.status?.toLowerCase() === 'offboarded'
                    ? 'Offboarded'
                    : detailTarget.status || 'Active'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Offboard Confirmation Dialog */}
      {confirmTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="offboard-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-lg">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-danger-soft)] text-[var(--color-danger)]">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 id="offboard-confirm-title" className="text-base font-semibold text-[var(--color-text)]">
                  Xác nhận Offboard nhân sự
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                  Thao tác này sẽ gửi yêu cầu tới Backend để vô hiệu hóa tài khoản{' '}
                  <strong className="text-[var(--color-text)]">{confirmTarget.full_name}</strong>,
                  thu hồi toàn bộ phiên đăng nhập Keycloak đang mở và gắn cờ{' '}
                  <strong>ORPHANED</strong> cho các tài sản đang nắm giữ.
                </p>
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor="offboard-reason"
                className="block text-xs font-medium text-[var(--color-text-secondary)]"
              >
                Lý do Offboard
              </label>
              <input
                id="offboard-reason"
                type="text"
                value={offboardReason}
                onChange={(e) => setOffboardReason(e.target.value)}
                placeholder="Ví dụ: Nhân sự nghỉ việc theo quyết định HR..."
                className="mt-1 w-full rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm text-[var(--color-text)]"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setConfirmTarget(null)}
                className="rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleConfirmOffboard()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-danger)] px-4 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Xác nhận Offboard
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
