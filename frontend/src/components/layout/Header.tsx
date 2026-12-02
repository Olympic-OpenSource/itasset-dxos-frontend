// SPDX-License-Identifier: Apache-2.0
import { LogOut, Menu } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { NAVIGATION_ITEMS } from '../../config/navigation';
import type { AppRole, UserProfile } from '../../types/auth';
import { RoleBadge } from '../common/RoleBadge';

interface HeaderProps {
  user: UserProfile | null;
  roles: readonly AppRole[];
  onLogout: () => void;
  onOpenMobileMenu: () => void;
}

export function Header({ user, roles, onLogout, onOpenMobileMenu }: HeaderProps) {
  const location = useLocation();
  const currentNav = NAVIGATION_ITEMS.find((item) => item.path === location.pathname);
  const breadcrumbLabel = currentNav
    ? `${currentNav.code !== 'HOME' ? `[${currentNav.code}] ` : ''}${currentNav.label}`
    : 'Hệ thống';

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-md p-2 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] lg:hidden"
          aria-label="Mở menu điều hướng"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--color-text-muted)]">
            IT Asset &amp; FinOps DX-OS
          </p>
          <h2 className="truncate text-sm font-semibold text-[var(--color-text)] sm:text-base">
            {breadcrumbLabel}
          </h2>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {user && (
          <div className="hidden items-center gap-2.5 sm:flex">
            <div className="text-right">
              <p className="text-sm font-medium text-[var(--color-text)]">{user.fullName}</p>
              <p className="text-xs text-[var(--color-text-muted)]">{user.email || user.username}</p>
            </div>
            <div className="flex gap-1">
              {roles.map((role) => (
                <RoleBadge key={role} role={role} />
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-1"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Đăng xuất</span>
        </button>
      </div>
    </header>
  );
}
