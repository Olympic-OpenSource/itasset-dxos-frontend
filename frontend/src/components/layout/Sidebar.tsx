// SPDX-License-Identifier: Apache-2.0
import {
  BarChart3,
  Bot,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Laptop,
  LayoutDashboard,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import type { NavItemConfig, NavSpaceCode } from '../../config/navigation';
import type { AppRole, UserProfile } from '../../types/auth';
import { RoleBadge } from '../common/RoleBadge';

const SPACE_ICONS: Record<NavSpaceCode, LucideIcon> = {
  HOME: LayoutDashboard,
  H: Laptop,
  P: ClipboardCheck,
  D: BarChart3,
  I: Bot,
};

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  isAuthenticated: boolean;
  user: UserProfile | null;
  roles: readonly AppRole[];
  navItems: readonly NavItemConfig[];
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  mobileOpen,
  isAuthenticated,
  user,
  roles,
  navItems,
  onToggleCollapse,
  onCloseMobile,
}: SidebarProps) {
  const renderSidebarContent = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)]">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-[var(--color-border)] px-4">
        <div className="flex min-w-0 items-center gap-3">
          <img
            src="/logo.png"
            alt="ITAsset DX-OS Logo"
            className="h-9 w-9 shrink-0 rounded-lg object-contain"
          />
          {!isCollapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[var(--color-text)]">
                ITAsset DX-OS
              </p>
              <p className="truncate text-xs text-[var(--color-text-muted)]">
                Asset &amp; FinOps Portal
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden rounded-md p-1.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)] lg:inline-flex"
          aria-label={isCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
        >
          {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-md p-1.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)] lg:hidden"
          aria-label="Đóng menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* User info */}
      {!isCollapsed && user && (
        <div className="border-b border-[var(--color-border)] px-4 py-3.5">
          <p className="truncate text-sm font-semibold text-[var(--color-text)]">{user.fullName}</p>
          <p className="truncate text-xs text-[var(--color-text-muted)]">@{user.username}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {roles.length > 0 ? (
              roles.map((role) => <RoleBadge key={role} role={role} />)
            ) : (
              <span className="text-xs text-[var(--color-warning)]">Chưa gán vai trò</span>
            )}
          </div>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Điều hướng H-P-D-I">
        {!isCollapsed && (
          <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            Không gian H-P-D-I
          </p>
        )}

        {navItems.map((item) => {
          const Icon = SPACE_ICONS[item.code];
          return (
            <NavLink
              key={item.id}
              to={item.path}
              end={item.path === '/'}
              onClick={onCloseMobile}
              title={isCollapsed ? `${item.code !== 'HOME' ? `[${item.code}] ` : ''}${item.label}` : undefined}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-lg px-2.5 py-2.5 text-sm transition-colors ${
                  isActive
                    ? 'bg-[var(--color-primary-soft)] font-semibold text-[var(--color-primary)]'
                    : 'font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]'
                }`
              }
            >
              <Icon className="h-5 w-5 shrink-0" />
              {!isCollapsed && (
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {item.code !== 'HOME' && (
                      <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-text)]">
                        {item.code}
                      </span>
                    )}
                    <span className="truncate">{item.label}</span>
                  </div>
                  <p className="truncate text-[11px] font-normal text-[var(--color-text-muted)]">
                    {item.subtitle}
                  </p>
                </div>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Session status footer */}
      <div className="border-t border-[var(--color-border)] p-3">
        <div
          className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs ${
            isAuthenticated
              ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
              : 'bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]'
          } ${isCollapsed ? 'justify-center' : ''}`}
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              isAuthenticated ? 'bg-[var(--color-success)]' : 'bg-[var(--color-text-muted)]'
            }`}
          />
          {!isCollapsed && (
            <div className="min-w-0">
              <p className="truncate font-semibold">
                {isAuthenticated ? 'SSO Đã xác thực' : 'Chưa xác thực'}
              </p>
              <p className="truncate text-[11px] opacity-85">Keycloak OIDC • PKCE</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 transform transition-transform duration-200 lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:block ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(collapsed)}
      </aside>
    </>
  );
}
