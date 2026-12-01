// SPDX-License-Identifier: Apache-2.0
import { ArrowRight, CheckCircle2, Globe, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthProvider';
import { hasAnyRole, ROLE_LABELS } from '../../auth/permissions';
import { PageHeader } from '../../components/common/PageHeader';
import { RoleBadge } from '../../components/common/RoleBadge';
import { envConfig } from '../../config/env';
import { NAVIGATION_ITEMS } from '../../config/navigation';

export function HomePage() {
  const { user, roles } = useAuth();
  const accessibleSpaces = NAVIGATION_ITEMS.filter(
    (item) => item.code !== 'HOME' && hasAnyRole(roles, item.allowedRoles),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        spaceTag="TRANG CHỦ HỆ THỐNG"
        title={`Xin chào, ${user?.fullName ?? 'Người dùng'}`}
        description="Nền tảng quản trị tài sản CNTT và tối ưu chi phí Cloud/SaaS theo kiến trúc H-P-D-I."
      />

      {/* Account & Gateway Summary */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[var(--color-text)]">
            <Shield className="h-4 w-4 text-[var(--color-primary)]" />
            <span>Thông tin phiên đăng nhập</span>
          </div>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--color-text-muted)]">Tài khoản</dt>
              <dd className="font-medium text-[var(--color-text)]">{user?.username}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--color-text-muted)]">Email</dt>
              <dd className="font-medium text-[var(--color-text)]">
                {user?.email || 'Chưa cập nhật'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-4">
              <dt className="text-[var(--color-text-muted)]">Vai trò được cấp</dt>
              <dd className="flex flex-wrap justify-end gap-1.5">
                {roles.length > 0 ? (
                  roles.map((role) => (
                    <span key={role} title={ROLE_LABELS[role]}>
                      <RoleBadge role={role} />
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-[var(--color-warning)]">
                    Chưa có vai trò hợp lệ trong token
                  </span>
                )}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[var(--color-text)]">
            <Globe className="h-4 w-4 text-[var(--color-success)]" />
            <span>Kết nối hạ tầng Core &amp; Gateway</span>
          </div>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--color-text-muted)]">Keycloak Realm</dt>
              <dd className="font-mono text-xs text-[var(--color-text)]">
                {envConfig.keycloakRealm}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[var(--color-text-muted)]">APISIX Gateway</dt>
              <dd className="truncate font-mono text-xs text-[var(--color-text)]">
                {envConfig.apiBaseUrl}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[var(--color-text-muted)]">Bearer JWT</dt>
              <dd className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-success)]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Tự động đính kèm qua API Client
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Authorized H-P-D-I Spaces */}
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
                  <h3 className="mt-2 text-base font-semibold text-[var(--color-text)]">
                    {space.label}
                  </h3>
                </div>
                <ArrowRight className="h-5 w-5 text-[var(--color-text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--color-primary)]" />
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-text-secondary)]">
            Tài khoản hiện tại chưa được gán vai trò thuộc nhóm Staff, Lead, IT_Admin hoặc FinOps.
            Vui lòng liên hệ quản trị viên Core để kiểm tra phân quyền trên Keycloak.
          </div>
        )}
      </section>
    </div>
  );
}
