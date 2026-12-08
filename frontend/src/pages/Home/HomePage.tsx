// SPDX-License-Identifier: Apache-2.0
import { ArrowRight, Clock3, PiggyBank, RefreshCw, Shield, WalletCards } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { fetchDashboardSummary } from '../../api/dashboard';
import type { ApiError, DashboardSummary } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { hasAnyRole, ROLE_LABELS } from '../../auth/permissions';
import { PageHeader } from '../../components/common/PageHeader';
import { RoleBadge } from '../../components/common/RoleBadge';
import { NAVIGATION_ITEMS } from '../../config/navigation';

type LoadState = 'loading' | 'ready' | 'error';

export function HomePage() {
  const { user, roles } = useAuth();
  const accessibleSpaces = NAVIGATION_ITEMS.filter(
    (item) => item.code !== 'HOME' && hasAnyRole(roles, item.allowedRoles),
  );
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadState('loading');
    setError(null);
    try {
      setSummary(await fetchDashboardSummary());
      setLoadState('ready');
    } catch (err: unknown) {
      setSummary(null);
      setLoadState('error');
      setError((err as ApiError)?.message ?? 'Không tải được số liệu trang chủ.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const canSelfService = hasAnyRole(roles, ['Staff', 'Lead', 'IT_Admin']);
  const canProcess = hasAnyRole(roles, ['Lead', 'IT_Admin']);
  const canFinOps = hasAnyRole(roles, ['FinOps', 'IT_Admin']);

  return (
    <div className="space-y-6">
      <PageHeader
        spaceTag="TRANG CHỦ HỆ THỐNG"
        title={`Xin chào, ${user?.fullName ?? 'Người dùng'}`}
        description="Số liệu theo vai trò đang đăng nhập. Ngân sách, tiết kiệm và hạn dùng lấy từ API."
      />

      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
        <div className="flex items-center gap-2.5 text-sm font-semibold text-[var(--color-text)]">
          <Shield className="h-4 w-4 text-[var(--color-primary)]" />
          <span>Phiên đăng nhập</span>
        </div>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-[var(--color-text-muted)]">Tài khoản</dt>
            <dd className="font-medium text-[var(--color-text)]">{user?.username}</dd>
          </div>
          <div>
            <dt className="text-[var(--color-text-muted)]">Email</dt>
            <dd className="font-medium text-[var(--color-text)]">{user?.email || 'Chưa cập nhật'}</dd>
          </div>
          <div>
            <dt className="text-[var(--color-text-muted)]">Vai trò</dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {roles.length > 0 ? (
                roles.map((role) => (
                  <span key={role} title={ROLE_LABELS[role]}>
                    <RoleBadge role={role} />
                  </span>
                ))
              ) : (
                <span className="text-xs text-[var(--color-warning)]">Chưa có vai trò hợp lệ</span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      {loadState === 'error' && (
        <div role="alert" className="rounded-xl border border-red-200 bg-[var(--color-danger-soft)] p-4 text-sm text-[var(--color-danger)]">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Thử lại
          </button>
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loadState === 'loading' && (
          <>
            <MetricCard title="Đơn của tôi đang chờ" loading value={null} emptyHint="" isEmpty={false} icon={<WalletCards className="h-4 w-4" />} />
            <MetricCard title="Tài sản sắp hết hạn" loading value={null} emptyHint="" isEmpty={false} icon={<Clock3 className="h-4 w-4" />} />
          </>
        )}
        {loadState === 'ready' && summary?.my_pending_requests.authorized && (
          <MetricCard
            title="Đơn của tôi đang chờ"
            loading={false}
            value={String(summary.my_pending_requests.count ?? 0)}
            emptyHint="Bạn không có đơn đang chờ."
            isEmpty={summary.my_pending_requests.count === 0}
            href={canSelfService ? '/self-service' : undefined}
            icon={<WalletCards className="h-4 w-4" />}
          />
        )}
        {loadState === 'ready' && summary?.department_pending_requests.authorized && (
          <MetricCard
            title="Đơn phòng ban đang chờ phê duyệt"
            loading={false}
            value={String(summary.department_pending_requests.count ?? 0)}
            emptyHint="Phòng ban không có đơn chờ duyệt."
            isEmpty={summary.department_pending_requests.count === 0}
            href={canProcess ? '/process' : undefined}
            icon={<Shield className="h-4 w-4" />}
          />
        )}
        {loadState === 'ready' && summary?.expiring_assets.authorized && (
          <MetricCard
            title="Tài sản sắp hết hạn"
            loading={false}
            value={String(summary.expiring_assets.count ?? 0)}
            emptyHint="Không có tài sản hết hạn trong 2 ngày tới."
            isEmpty={summary.expiring_assets.count === 0}
            href={canSelfService ? '/self-service' : undefined}
            icon={<Clock3 className="h-4 w-4" />}
          />
        )}
        {loadState === 'ready' && summary?.open_finops_savings.authorized && (
          <MetricCard
            title="Tiết kiệm FinOps đang mở"
            loading={false}
            value={`${summary.open_finops_savings.amount ?? 0} ${summary.open_finops_savings.currency ?? 'USD'}`}
            emptyHint="Không có khuyến nghị mở."
            isEmpty={(summary.open_finops_savings.amount ?? 0) === 0}
            href={canFinOps ? '/finops-ai' : undefined}
            icon={<PiggyBank className="h-4 w-4" />}
          />
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
          Các phân hệ được cấp quyền ({accessibleSpaces.length})
        </h2>
        {accessibleSpaces.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {accessibleSpaces.map((space) => (
              <Link
                key={space.id}
                to={space.path}
                className="group flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]/30"
              >
                <div>
                  <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-[var(--color-text)]">
                    [{space.code}] {space.subtitle}
                  </span>
                  <h3 className="mt-2 text-base font-semibold text-[var(--color-text)]">{space.label}</h3>
                </div>
                <ArrowRight className="h-5 w-5 text-[var(--color-text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--color-primary)]" />
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-text-secondary)]">
            Tài khoản hiện tại chưa được gán vai trò thuộc nhóm Staff, Lead, IT_Admin hoặc FinOps.
          </div>
        )}
      </section>
    </div>
  );
}

function MetricCard({
  title,
  value,
  loading,
  isEmpty,
  emptyHint,
  href,
  icon,
}: {
  title: string;
  value: string | null;
  loading: boolean;
  isEmpty: boolean;
  emptyHint: string;
  href?: string;
  icon: ReactNode;
}) {
  const body = (
    <>
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
        {icon}
        {title}
      </div>
      {loading ? (
        <p className="mt-3 h-8 w-16 animate-pulse rounded bg-slate-200" aria-label="Đang tải" />
      ) : (
        <p className="mt-3 text-2xl font-semibold text-[var(--color-text)]">{value}</p>
      )}
      {!loading && isEmpty && <p className="mt-1 text-xs text-[var(--color-text-secondary)]">{emptyHint}</p>}
    </>
  );
  const className =
    'rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-left shadow-xs';
  if (!href || loading) {
    return <article className={className}>{body}</article>;
  }
  return (
    <Link to={href} className={`${className} transition-colors hover:border-[var(--color-primary)]`}>
      {body}
    </Link>
  );
}
