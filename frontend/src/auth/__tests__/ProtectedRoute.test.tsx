// SPDX-License-Identifier: Apache-2.0
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { AuthContextValue } from '../../types/auth';
import { ProtectedRoute } from '../ProtectedRoute';
import { AuthContext } from '../useAuth';

function renderWithAuth(authOverrides: Partial<AuthContextValue>, allowedRoles?: ('Staff' | 'Lead' | 'IT_Admin' | 'FinOps')[]) {
  const value: AuthContextValue = {
    isAuthenticated: false,
    isLoading: false,
    user: null,
    roles: [],
    authError: null,
    login: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
    retryInit: vi.fn().mockResolvedValue(undefined),
    getAccessToken: vi.fn().mockResolvedValue(null),
    ...authOverrides,
  };

  return render(
    <MemoryRouter>
      <AuthContext.Provider value={value}>
        <ProtectedRoute allowedRoles={allowedRoles}>
          <div>Protected Content</div>
        </ProtectedRoute>
      </AuthContext.Provider>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute', () => {
  it('shows loading screen while authenticating', () => {
    renderWithAuth({ isLoading: true });
    expect(screen.getByText(/Đang xác thực phiên đăng nhập Keycloak/i)).toBeInTheDocument();
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
  });

  it('shows auth error screen when Keycloak fails', () => {
    renderWithAuth({ authError: 'Keycloak unreachable' });
    expect(screen.getByText(/Không thể kết nối Keycloak SSO/i)).toBeInTheDocument();
    expect(screen.getByText('Keycloak unreachable')).toBeInTheDocument();
  });

  it('shows login page when unauthenticated', () => {
    renderWithAuth({ isAuthenticated: false });
    expect(screen.getByRole('button', { name: /Đăng nhập qua Keycloak SSO/i })).toBeInTheDocument();
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
  });

  it('shows 403 Forbidden page when authenticated user lacks required role', () => {
    renderWithAuth(
      {
        isAuthenticated: true,
        user: { id: '1', username: 'staff01', fullName: 'Staff User', email: 's@corp.vn' },
        roles: ['Staff'],
      },
      ['FinOps'],
    );

    expect(screen.getByText(/HTTP 403/i)).toBeInTheDocument();
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
  });

  it('renders protected content when user has required role', () => {
    renderWithAuth(
      {
        isAuthenticated: true,
        user: { id: '2', username: 'finops01', fullName: 'FinOps User', email: 'f@corp.vn' },
        roles: ['FinOps'],
      },
      ['FinOps'],
    );

    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });
});
