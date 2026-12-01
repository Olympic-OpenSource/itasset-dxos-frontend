// SPDX-License-Identifier: Apache-2.0
import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { hasAnyRole } from '../auth/permissions';
import { Header } from '../components/layout/Header';
import { Sidebar } from '../components/layout/Sidebar';
import { NAVIGATION_ITEMS } from '../config/navigation';

export function MainLayout() {
  const { isAuthenticated, user, roles, logout } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleItems = NAVIGATION_ITEMS.filter((item) => hasAnyRole(roles, item.allowedRoles));

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-[var(--color-bg)]">
      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        isAuthenticated={isAuthenticated}
        user={user}
        roles={roles}
        navItems={visibleItems}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          user={user}
          roles={roles}
          onLogout={() => void logout()}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
