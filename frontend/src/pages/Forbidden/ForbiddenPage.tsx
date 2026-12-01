// SPDX-License-Identifier: Apache-2.0
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthProvider';
import { RoleBadge } from '../../components/common/RoleBadge';
import type { AppRole } from '../../types/auth';

interface ForbiddenPageProps {
  requiredRoles?: readonly AppRole[];
}

export function ForbiddenPage({ requiredRoles }: ForbiddenPageProps) {
  const { roles } = useAuth();

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="w-full max-w-lg rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--color-danger-soft)] text-[var(--color-danger)]">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <p className="mt-4 text-xs font-bold uppercase tracking-widest text-[var(--color-danger)]">
          HTTP 403 • Access Denied
        </p>
        <h1 className="mt-1.5 text-xl font-semibold text-[var(--color-text)]">
          Bạn không có quyền truy cập khu vực này
        </h1>
        <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
          Trang bạn đang cố truy cập yêu cầu vai trò phù hợp trong hệ thống Keycloak.
        </p>

        <div className="mt-5 space-y-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-4 text-left text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-[var(--color-text-secondary)]">
              Vai trò hiện tại của bạn:
            </span>
            {roles.length > 0 ? (
              roles.map((role) => <RoleBadge key={role} role={role} />)
            ) : (
              <span className="text-[var(--color-warning)]">Không có</span>
            )}
          </div>
          {requiredRoles && requiredRoles.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-[var(--color-text-secondary)]">
                Vai trò yêu cầu:
              </span>
              {requiredRoles.map((role) => (
                <RoleBadge key={role} role={role} />
              ))}
            </div>
          )}
        </div>

        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay về Trang chủ
        </Link>
      </div>
    </div>
  );
}
