// SPDX-License-Identifier: Apache-2.0
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import * as dashboardApi from '../../../api/dashboard';
import { AuthContext } from '../../../auth/useAuth';
import type { AppRole, AuthContextValue } from '../../../types/auth';
import { HomePage } from '../HomePage';

vi.mock('../../../api/dashboard', () => ({
  fetchDashboardSummary: vi.fn(),
}));

function renderHome(roles: AppRole[]) {
  const authValue: AuthContextValue = {
    isAuthenticated: true,
    isLoading: false,
    user: { id: 'u1', username: 'staff01', fullName: 'Staff User', email: 's@corp.vn' },
    roles,
    authError: null,
    login: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
    retryInit: vi.fn().mockResolvedValue(undefined),
    getAccessToken: vi.fn().mockResolvedValue('token'),
  };
  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('HomePage dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows staff counts and hides department and savings cards', async () => {
    vi.mocked(dashboardApi.fetchDashboardSummary).mockResolvedValue({
      my_pending_requests: { authorized: true, count: 2 },
      department_pending_requests: { authorized: false, count: null },
      expiring_assets: { authorized: true, count: 0 },
      open_finops_savings: { authorized: false, amount: null, currency: null },
    });
    renderHome(['Staff']);
    expect(await screen.findByText('2')).toBeInTheDocument();
    expect(screen.getByText('Đơn của tôi đang chờ')).toBeInTheDocument();
    expect(screen.getByText('Không có tài sản hết hạn trong 2 ngày tới.')).toBeInTheDocument();
    expect(screen.queryByText('Đơn phòng ban đang chờ phê duyệt')).not.toBeInTheDocument();
    expect(screen.queryByText('Tiết kiệm FinOps đang mở')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Đơn của tôi đang chờ/i })).toHaveAttribute('href', '/self-service');
  });

  it('shows an error state with retry', async () => {
    vi.mocked(dashboardApi.fetchDashboardSummary).mockRejectedValue({
      message: 'Không tải được số liệu trang chủ.',
    });
    renderHome(['Staff']);
    expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được số liệu trang chủ.');
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
  });

  it('shows FinOps savings from the API', async () => {
    vi.mocked(dashboardApi.fetchDashboardSummary).mockResolvedValue({
      my_pending_requests: { authorized: true, count: 0 },
      department_pending_requests: { authorized: false, count: null },
      expiring_assets: { authorized: true, count: 1 },
      open_finops_savings: { authorized: true, amount: 42.5, currency: 'USD' },
    });
    renderHome(['FinOps']);
    expect(await screen.findByText('42.5 USD')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('link', { name: /Tiết kiệm FinOps đang mở/i })).toHaveAttribute(
        'href',
        '/finops-ai',
      );
    });
  });
});
