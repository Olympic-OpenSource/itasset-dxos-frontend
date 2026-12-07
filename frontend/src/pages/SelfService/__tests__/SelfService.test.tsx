// SPDX-License-Identifier: Apache-2.0
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as selfServiceApi from '../../../api/selfService';
import type { ApiError } from '../../../api/types';
import { useAuth } from '../../../auth/useAuth';
import type { AppRole, AuthContextValue } from '../../../types/auth';
import { MyAssets } from '../MyAssets';
import { RequestForm } from '../RequestForm';
import { SelfServicePage } from '../SelfServicePage';

vi.mock('../../../api/selfService', () => ({
  fetchMyAssets: vi.fn(),
  fetchMyRequests: vi.fn(),
  createResourceRequest: vi.fn(),
  fetchSandboxQuote: vi.fn(),
}));

vi.mock('../../../auth/useAuth', () => ({
  useAuth: vi.fn(),
}));

function mockAuthRoles(roles: AppRole[]): void {
  vi.mocked(useAuth).mockReturnValue({
    isLoading: false,
    isAuthenticated: true,
    user: { id: 'user-1', username: 'tester', fullName: 'Tester', email: 'tester@example.com' },
    roles,
    authError: null,
    login: vi.fn(),
    logout: vi.fn(),
    retryInit: vi.fn(),
    getAccessToken: vi.fn(),
  } satisfies AuthContextValue);
}

const withinBudgetQuote = {
  available: true,
  within_budget: true,
  budget_configured: true,
  cpu: 0.5,
  memory_mb: 256,
  ttl_days: 7,
  currency: 'USD',
  provider: 'azure',
  region: 'eastus',
  instance_type: 'Standard_B1s',
  vcpu: 1,
  priced_memory_gb: 1,
  hourly_price: 0.02,
  catalog_monthly_price: 14.6,
  estimated_period_cost: 3.36,
  estimated_monthly_cost: 3.36,
  budget_limit: 100,
  current_spend: 10,
  pending_commit: 0,
  remaining_after: 86.64,
  over_amount: 0,
  price_unit: 'hour',
  reason: null,
};

describe('MyAssets (Self-service [H])', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthRoles(['Staff']);
  });

  it('renders assets returned from GET /api/v1/assets', async () => {
    vi.mocked(selfServiceApi.fetchMyAssets).mockResolvedValueOnce([
      {
        id: 'ast-1',
        asset_tag: 'ENG-VM-01',
        name: 'sandbox-dev-01',
        asset_type: 'vm',
        specs: {
          cpu: 0.5,
          memory_mb: 256,
          expires_at: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
        },
        status: 'PROVISIONED',
        created_at: '2026-12-01T10:00:00Z',
      },
      {
        id: 'ast-2',
        name: 'GitLab Ultimate',
        asset_type: 'saas',
        specs: { plan: '1 Seat' },
        status: 'EXPIRING_SOON',
        created_at: '2026-11-01T10:00:00Z',
      },
    ]);

    render(<MyAssets />);

    expect(await screen.findByText('sandbox-dev-01')).toBeInTheDocument();
    expect(screen.getByText('ENG-VM-01')).toBeInTheDocument();
    expect(screen.getByText('GitLab Ultimate')).toBeInTheDocument();
    expect(screen.getByText('0.5 vCPU • 256 MB RAM')).toBeInTheDocument();
    expect(screen.getByText('Đã cấp phát (Provisioned)')).toBeInTheDocument();
    expect(screen.getByText('Sắp hết hạn')).toBeInTheDocument();
    expect(screen.getByTestId('my-assets-scroll-container')).toHaveClass('max-h-[440px]', 'overflow-auto');
    expect(screen.getByRole('columnheader', { name: 'Trạng thái' })).toHaveClass('sticky', 'right-0');
  });

  it('formats cloud VM specs concisely without raw JSON blowout', async () => {
    vi.mocked(selfServiceApi.fetchMyAssets).mockResolvedValueOnce([
      {
        id: 'ast-cloud-1',
        asset_tag: 'az-vm-001',
        name: 'Azure VM az-vm-001',
        asset_type: 'CLOUD_VM',
        specs: {
          vcpu: 8,
          memory_gb: 112,
          instance_type: 'Standard_D13_v2',
          provider: 'azure',
          region: 'eastus',
        },
        status: 'IN_USE',
        created_at: '2026-12-01T10:00:00Z',
      },
    ]);

    render(<MyAssets />);

    expect(await screen.findByText('Azure VM az-vm-001')).toBeInTheDocument();
    expect(screen.getByText('8 vCPU • 112 GB RAM • Standard_D13_v2 • AZURE • eastus')).toBeInTheDocument();
    expect(screen.getByText('Đang sử dụng')).toBeInTheDocument();
    expect(screen.getByText('Chưa có hạn dùng')).toBeInTheDocument();
  });

  it('shows expiring and expired TTL labels and creates a renewal request', async () => {
    const soon = new Date(Date.now() + 20 * 60 * 60 * 1000).toISOString();
    const past = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    vi.mocked(selfServiceApi.fetchMyAssets).mockResolvedValueOnce([
      {
        id: 'ast-soon',
        name: 'sandbox-soon',
        asset_type: 'sandbox',
        specs: { cpu: 0.5, memory_mb: 256, expires_at: soon },
        status: 'PROVISIONED',
      },
      {
        id: 'ast-old',
        name: 'sandbox-old',
        asset_type: 'sandbox',
        specs: { cpu: 1, memory_mb: 512, expires_at: past },
        status: 'PROVISIONED',
      },
    ]);
    vi.mocked(selfServiceApi.fetchSandboxQuote).mockResolvedValue(withinBudgetQuote);
    vi.mocked(selfServiceApi.createResourceRequest).mockResolvedValue({
      id: 'REQ-RENEW',
      status: 'PENDING',
      estimated_monthly_cost: 3.36,
    });

    render(<MyAssets />);
    expect(await screen.findByText('Sắp hết hạn')).toBeInTheDocument();
    expect(screen.getByText('Đã hết hạn')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Xin gia hạn' })[0]);
    expect(await screen.findByRole('dialog', { name: 'Xin gia hạn tài sản' })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Tạo yêu cầu gia hạn' })).toBeEnabled();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tạo yêu cầu gia hạn' }));
    await waitFor(() => {
      expect(selfServiceApi.createResourceRequest).toHaveBeenCalledWith(
        expect.objectContaining({
          renewal: true,
          source_asset_id: 'ast-soon',
          spec: { cpu: 0.5, memory_mb: 256 },
          ttl_days: 7,
        }),
      );
    });
  });

  it('renders error state when GET /api/v1/assets fails', async () => {
    const error: ApiError = {
      code: 'NETWORK_ERROR',
      status: null,
      message: 'Không thể kết nối tới API Gateway (APISIX).',
    };
    vi.mocked(selfServiceApi.fetchMyAssets).mockRejectedValueOnce(error);

    render(<MyAssets />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không thể kết nối tới API Gateway (APISIX).',
    );
  });

  it('hides scope toggle for Staff role and calls fetchMyAssets with default args', async () => {
    mockAuthRoles(['Staff']);
    vi.mocked(selfServiceApi.fetchMyAssets).mockResolvedValueOnce([
      {
        id: 'ast-staff-1',
        name: 'staff-sandbox-01',
        asset_type: 'sandbox',
        status: 'PROVISIONED',
      },
    ]);

    render(<MyAssets />);

    expect(await screen.findByText('staff-sandbox-01')).toBeInTheDocument();
    expect(screen.queryByTestId('mine-scope-toggle')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tài sản của tôi' })).not.toBeInTheDocument();
    expect(selfServiceApi.fetchMyAssets).toHaveBeenCalledWith();
  });

  it.each<AppRole>(['Lead', 'IT_Admin', 'FinOps'])(
    'shows [Tất cả | Tài sản của tôi] toggle for %s and switches ?mine=true/false',
    async (role) => {
      mockAuthRoles([role]);
      vi.mocked(selfServiceApi.fetchMyAssets)
        .mockResolvedValueOnce([
          { id: 'ast-1', name: 'dept-vm-01', asset_type: 'vm', status: 'ACTIVE' },
          { id: 'ast-2', name: 'dept-vm-02', asset_type: 'vm', status: 'ACTIVE' },
          { id: 'ast-3', name: 'my-laptop-01', asset_type: 'sandbox', status: 'PROVISIONED' },
        ])
        .mockResolvedValueOnce([
          { id: 'ast-3', name: 'my-laptop-01', asset_type: 'sandbox', status: 'PROVISIONED' },
        ])
        .mockResolvedValueOnce([
          { id: 'ast-1', name: 'dept-vm-01', asset_type: 'vm', status: 'ACTIVE' },
          { id: 'ast-2', name: 'dept-vm-02', asset_type: 'vm', status: 'ACTIVE' },
          { id: 'ast-3', name: 'my-laptop-01', asset_type: 'sandbox', status: 'PROVISIONED' },
        ]);

      render(<MyAssets />);

      expect(await screen.findByText('dept-vm-01')).toBeInTheDocument();
      const toggleGroup = screen.getByTestId('mine-scope-toggle');
      expect(screen.getByTestId('mine-scope-badge')).toHaveTextContent(
        'Đang xem: 3 tài sản trong phạm vi quản lý',
      );
      expect(selfServiceApi.fetchMyAssets).toHaveBeenCalledWith({ mine: false });

      fireEvent.click(within(toggleGroup).getByRole('button', { name: 'Tài sản của tôi' }));

      await waitFor(() => {
        expect(selfServiceApi.fetchMyAssets).toHaveBeenCalledWith({ mine: true });
      });
      expect(await screen.findByTestId('mine-scope-badge')).toHaveTextContent(
        'Đang xem: 1 tài sản cá nhân',
      );
      expect(screen.getByText('my-laptop-01')).toBeInTheDocument();
      expect(screen.queryByText('dept-vm-01')).not.toBeInTheDocument();

      fireEvent.click(within(toggleGroup).getByRole('button', { name: 'Tất cả' }));

      await waitFor(() => {
        expect(selfServiceApi.fetchMyAssets).toHaveBeenLastCalledWith({ mine: false });
      });
      expect(await screen.findByTestId('mine-scope-badge')).toHaveTextContent(
        'Đang xem: 3 tài sản trong phạm vi quản lý',
      );
    },
  );

  it('shows friendly empty state when mine=true has no personal assets and allows switching back', async () => {
    mockAuthRoles(['IT_Admin']);
    vi.mocked(selfServiceApi.fetchMyAssets)
      .mockResolvedValueOnce([{ id: 'ast-1', name: 'dept-vm-01', asset_type: 'vm', status: 'ACTIVE' }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'ast-1', name: 'dept-vm-01', asset_type: 'vm', status: 'ACTIVE' }]);

    render(<MyAssets />);
    expect(await screen.findByText('dept-vm-01')).toBeInTheDocument();

    const toggleGroup = screen.getByTestId('mine-scope-toggle');
    fireEvent.click(within(toggleGroup).getByRole('button', { name: 'Tài sản của tôi' }));

    expect(
      await screen.findByText('Bạn hiện chưa được gán trực tiếp tài sản cá nhân nào.'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('mine-scope-badge')).toHaveTextContent(
      'Đang xem: 0 tài sản cá nhân',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Xem tất cả tài sản' }));

    await waitFor(() => {
      expect(selfServiceApi.fetchMyAssets).toHaveBeenLastCalledWith({ mine: false });
    });
    expect(await screen.findByText('dept-vm-01')).toBeInTheDocument();
  });
});

describe('RequestForm (TTL Validation, Poka-yoke 422 & Valid Request)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(selfServiceApi.fetchSandboxQuote).mockResolvedValue(withinBudgetQuote);
  });

  it.each(['0', '-3', '2.5'])('blocks invalid TTL "%s" on client without calling API', async (badTtl) => {
    render(<RequestForm />);

    fireEvent.change(screen.getByLabelText(/Thời hạn sử dụng/i), { target: { value: badTtl } });
    fireEvent.change(screen.getByLabelText(/Lý do xin cấp/i), {
      target: { value: 'Kiểm thử validation TTL' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Gửi yêu cầu cấp tài nguyên/i }));

    expect(
      await screen.findByText(/Thời hạn sử dụng phải là số nguyên dương/i),
    ).toBeInTheDocument();
    expect(selfServiceApi.createResourceRequest).not.toHaveBeenCalled();
  });

  it('blocks TTL > 14 days on client with inline field error', async () => {
    render(<RequestForm />);

    fireEvent.change(screen.getByLabelText(/Thời hạn sử dụng/i), { target: { value: '15' } });
    fireEvent.change(screen.getByLabelText(/Lý do xin cấp/i), {
      target: { value: 'Xin cấp quá 14 ngày' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Gửi yêu cầu cấp tài nguyên/i }));

    expect(
      await screen.findByText(/Thời hạn sử dụng tối đa là 14 ngày theo quy chế/i),
    ).toBeInTheDocument();
    expect(selfServiceApi.createResourceRequest).not.toHaveBeenCalled();
  });

  it('blocks CPU > 4 and RAM > 4096 on client matching Backend Poka-yoke limits', async () => {
    render(<RequestForm />);

    fireEvent.change(screen.getByLabelText(/Số vCPU/i), { target: { value: '32' } });
    fireEvent.change(screen.getByLabelText(/RAM \(MB\)/i), { target: { value: '8192' } });
    fireEvent.change(screen.getByLabelText(/Lý do xin cấp/i), {
      target: { value: 'Xin cấp vượt trần Poka-yoke' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Gửi yêu cầu cấp tài nguyên/i }));

    expect(
      await screen.findByText(/Số vCPU tối đa là 4 vCPU theo quy chế Poka-yoke/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Dung lượng RAM tối đa là 4096 MB theo quy chế Poka-yoke/i),
    ).toBeInTheDocument();
    expect(selfServiceApi.createResourceRequest).not.toHaveBeenCalled();
  });

  it('displays red 422 Poka-yoke alert and retains form values for editing', async () => {
    const error422: ApiError = {
      code: 'VALIDATION_ERROR',
      status: 422,
      message: 'Poka-yoke: department budget exceeded',
      details: ['Poka-yoke: department budget exceeded'],
    };
    vi.mocked(selfServiceApi.createResourceRequest).mockRejectedValueOnce(error422);

    render(<RequestForm />);

    fireEvent.change(screen.getByLabelText(/Số vCPU/i), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText(/Thời hạn sử dụng/i), { target: { value: '7' } });
    fireEvent.change(screen.getByLabelText(/Lý do xin cấp/i), {
      target: { value: 'Test vượt ngân sách phòng ban' },
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Gửi yêu cầu cấp tài nguyên/i })).toBeEnabled();
    });
    fireEvent.click(screen.getByRole('button', { name: /Gửi yêu cầu cấp tài nguyên/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Yêu cầu bị từ chối bởi luật Poka-yoke (HTTP 422)');
    expect(alert).toHaveTextContent('Poka-yoke: department budget exceeded');
    expect(screen.getByLabelText(/Số vCPU/i)).toHaveValue(2);
    expect(screen.getByLabelText(/Thời hạn sử dụng/i)).toHaveValue(7);
    expect(screen.queryByText(/Đã gửi yêu cầu thành công/i)).not.toBeInTheDocument();
  });

  it('submits valid payload matching Backend contract and shows Pending status', async () => {
    const onCreated = vi.fn();
    vi.mocked(selfServiceApi.createResourceRequest).mockResolvedValueOnce({
      id: 'REQ-2026-001',
      status: 'PENDING',
      estimated_monthly_cost: 11.25,
      webhook: { status: 'sent', http_status: 200 },
    });

    render(<RequestForm onRequestCreated={onCreated} />);

    fireEvent.change(screen.getByLabelText(/Lý do xin cấp/i), {
      target: { value: 'Kiểm thử API Sprint 2' },
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Gửi yêu cầu cấp tài nguyên/i })).toBeEnabled();
    });
    fireEvent.click(screen.getByRole('button', { name: /Gửi yêu cầu cấp tài nguyên/i }));

    const statusBanner = await screen.findByRole('status');
    expect(statusBanner).toHaveTextContent('Đã gửi yêu cầu thành công');
    expect(statusBanner).toHaveTextContent('REQ-2026-001');
    expect(statusBanner).toHaveTextContent('Chờ phê duyệt');
    expect(statusBanner).toHaveTextContent('sent');

    await waitFor(() => {
      expect(selfServiceApi.createResourceRequest).toHaveBeenCalledWith({
        asset_type: 'sandbox',
        asset_name: 'eng-sandbox-01',
        spec: { cpu: 0.5, memory_mb: 256 },
        ttl_days: 7,
        reason: 'Kiểm thử API Sprint 2',
      });
      expect(onCreated).toHaveBeenCalledTimes(1);
    });
  });

  it('refreshes the cloud_pricing quote when CPU changes and blocks an over-budget submit', async () => {
    vi.mocked(selfServiceApi.fetchSandboxQuote).mockImplementation(async (params) => {
      if (params.cpu >= 2) {
        return {
          ...withinBudgetQuote,
          cpu: params.cpu,
          ttl_days: params.ttl_days,
          hourly_price: 0.5,
          estimated_period_cost: 84,
          within_budget: false,
          over_amount: 12,
          remaining_after: -12,
          reason: 'budget_exceeded',
        };
      }
      return { ...withinBudgetQuote, cpu: params.cpu, ttl_days: params.ttl_days };
    });

    render(<RequestForm />);
    expect(await screen.findByText(/Standard_B1s/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Số vCPU/i), { target: { value: '2' } });
    expect(await screen.findByText(/vượt ngân sách phòng ban/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi yêu cầu cấp tài nguyên/i })).toBeDisabled();
    expect(selfServiceApi.createResourceRequest).not.toHaveBeenCalled();
  });
});

describe('SelfServicePage modal workflow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthRoles(['Staff']);
    vi.mocked(selfServiceApi.fetchMyAssets).mockResolvedValue([]);
    vi.mocked(selfServiceApi.fetchMyRequests).mockResolvedValue([]);
    vi.mocked(selfServiceApi.fetchSandboxQuote).mockResolvedValue(withinBudgetQuote);
  });

  it('opens and closes RequestForm modal from header button', async () => {
    render(<SelfServicePage />);

    const openBtn = await screen.findByRole('button', { name: /Xin cấp tài nguyên/i });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(openBtn);
    expect(screen.getByRole('dialog', { name: 'Xin cấp tài nguyên' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Đóng biểu mẫu xin cấp tài nguyên/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
