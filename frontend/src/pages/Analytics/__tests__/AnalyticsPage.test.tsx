// SPDX-License-Identifier: Apache-2.0
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as analyticsApi from '../../../api/analytics';
import type { ApiError } from '../../../api/types';
import { envConfig, sanitizeHttpUrl } from '../../../config/env';
import * as analyticsService from '../../../services/analyticsService';
import { AnalyticsPage } from '../AnalyticsPage';

vi.mock('../../../api/analytics', () => ({
  fetchAnalyticsAssets: vi.fn(),
  fetchAnalyticsUsers: vi.fn(),
  fetchAnalyticsFinOpsRecommendations: vi.fn(),
  fetchMetabaseEmbedUrl: vi.fn(),
}));

vi.mock('../../../services/analyticsService', () => ({
  fetchEmbeddedAnalyticsUrl: vi.fn(),
}));

describe('AnalyticsPage (Day 3 Metabase & Cost Analytics)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    envConfig.metabaseBaseUrl = 'http://localhost:3002';
    envConfig.metabaseDashboardUrl = '';
    envConfig.analyticsEmbedMock = false;
    vi.mocked(analyticsService.fetchEmbeddedAnalyticsUrl).mockResolvedValue(null);
  });

  it('renders department costs by currency, shadow IT breakdown, and unconfirmed actual savings honestly', async () => {
    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockResolvedValueOnce([
      {
        id: 'a1',
        asset_tag: 'az-vm-001',
        name: 'Azure VM 001',
        asset_type: 'CLOUD_VM',
        status: 'PROVISIONED',
        department_id: 'd1',
        assigned_to: 'u1',
        monthly_cost: 120.5,
        currency: 'USD',
      },
      {
        id: 'a2',
        asset_tag: 'az-vm-021',
        name: 'Azure VM 021',
        asset_type: 'CLOUD_VM',
        status: 'ORPHANED',
        department_id: 'd2',
        assigned_to: 'u2',
        monthly_cost: 80,
        currency: 'USD',
      },
      {
        id: 'a3',
        asset_tag: 'SAAS-FIGMA-01',
        name: 'Figma Enterprise',
        asset_type: 'SAAS_LICENSE',
        status: 'PROVISIONED',
        department_id: 'd2',
        assigned_to: null,
        monthly_cost: 45,
        currency: 'USD',
      },
      {
        id: 'a4',
        asset_tag: 'az-vm-revoked',
        name: 'Revoked VM',
        asset_type: 'CLOUD_VM',
        status: 'REVOKED',
        department_id: 'd1',
        assigned_to: 'u1',
        monthly_cost: 500,
        currency: 'USD',
      },
    ]);

    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([
      {
        id: 'u1',
        username: 'staff01',
        role: 'Staff',
        department_id: 'd1',
        department_name: 'Engineering',
        is_active: true,
      },
      {
        id: 'u2',
        username: 'staff_offboard_01',
        role: 'Staff',
        department_id: 'd2',
        department_name: 'Marketing',
        is_active: false,
      },
    ]);

    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: true,
      total_savings_usd: 80,
      items: [
        {
          id: 'r1',
          asset_id: 'a2',
          recommendation_type: 'RECLAIM_ORPHANED',
          current_monthly_cost: 80,
          estimated_monthly_savings: 80,
          rationale: 'Orphaned asset',
          status: 'OPEN',
        },
      ],
    });

    render(<AnalyticsPage />);

    // Revoked VM ($500) must be excluded: 120.5 + 80 + 45 = $245.50 USD
    expect(await screen.findByText('$245.50 USD')).toBeInTheDocument();
    expect(screen.getByText(/Trên 3 tài sản đang theo dõi/i)).toBeInTheDocument();

    // Department breakdown
    expect(screen.getAllByText('Engineering').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Marketing').length).toBeGreaterThan(0);

    // Anomalies: 2 assets ($125.00 USD)
    expect(screen.getByText('2 tài sản')).toBeInTheDocument();
    expect(screen.getByText('Orphaned (Offboarded owner)')).toBeInTheDocument();
    expect(screen.getByText('Unassigned (Shadow IT)')).toBeInTheDocument();

    // Projected vs Actual: OPEN=$80, EXECUTED=0 -> honest unconfirmed message
    expect(screen.getByText(/Dự kiến: \$80\.00 USD \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Chưa có dữ liệu tiết kiệm thực tế xác nhận/i)).toBeInTheDocument();

    // Safe Metabase fallback (no public dashboard bypass)
    expect(screen.getByText(/Chưa bật nhúng iframe Metabase/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Mở Metabase trong tab riêng/i })).toHaveAttribute(
      'href',
      'http://localhost:3002',
    );
  });

  it('shows empty state when backend returns zero active assets', async () => {
    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: false,
      total_savings_usd: 0,
      items: [],
    });

    render(<AnalyticsPage />);

    expect(
      await screen.findByText(/Chưa có tài sản Cloud\/SaaS đang hoạt động trong hệ thống/i),
    ).toBeInTheDocument();
  });

  it('shows error alert and supports retry when Backend /assets fails', async () => {
    const err: ApiError = {
      code: 'NETWORK_ERROR',
      status: null,
      message: 'Không thể kết nối tới API Gateway (APISIX).',
    };
    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockRejectedValueOnce(err);
    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: false,
      total_savings_usd: 0,
      items: [],
    });

    render(<AnalyticsPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa thể tải dữ liệu phân tích từ Backend: Không thể kết nối tới API Gateway (APISIX).',
    );

    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: false,
      total_savings_usd: 0,
      items: [],
    });

    fireEvent.click(screen.getByRole('button', { name: /Thử lại/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/Chưa có tài sản Cloud\/SaaS đang hoạt động trong hệ thống/i),
      ).toBeInTheDocument();
    });
  });

  it('renders Metabase iframe and handles load and reload when embed URL is configured', async () => {
    envConfig.metabaseDashboardUrl = 'http://localhost:3002/embed/dashboard/signed-token';
    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: false,
      total_savings_usd: 0,
      items: [],
    });

    render(<AnalyticsPage />);

    const iframe = await screen.findByTitle('ITAsset & FinOps — Cost Analytics');
    expect(iframe).toHaveAttribute('src', 'http://localhost:3002/embed/dashboard/signed-token');
    expect(screen.getByText(/Đang tải bảng điều khiển Metabase/i)).toBeInTheDocument();

    fireEvent.load(iframe);
    expect(screen.queryByText(/Đang tải bảng điều khiển Metabase/i)).not.toBeInTheDocument();

    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: false,
      total_savings_usd: 0,
      items: [],
    });

    fireEvent.click(screen.getByRole('button', { name: 'Làm mới' }));
    expect(await screen.findByText(/Đang tải bảng điều khiển Metabase/i)).toBeInTheDocument();
  });

  it('rejects unsafe non-http(s) URLs in sanitizeHttpUrl', () => {
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeHttpUrl('http://localhost:3002/')).toBe('http://localhost:3002');
    expect(sanitizeHttpUrl('https://bi.example.org/embed/dashboard/abc')).toBe(
      'https://bi.example.org/embed/dashboard/abc',
    );
  });

  it('keeps mixed currencies separate without fake conversion and shows truncation note above 8 anomalies', async () => {
    const manyOrphans = Array.from({ length: 9 }, (_, i) => ({
      id: `o-${i + 1}`,
      asset_tag: `ORPH-${i + 1}`,
      name: `Orphan ${i + 1}`,
      asset_type: 'CLOUD_VM',
      status: 'ORPHANED',
      department_id: 'd1',
      assigned_to: null,
      monthly_cost: 10,
      currency: 'USD',
    }));

    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockResolvedValueOnce([
      ...manyOrphans,
      {
        id: 'vnd-1',
        asset_tag: 'SAAS-VN-1',
        name: 'VN SaaS',
        asset_type: 'SAAS_LICENSE',
        status: 'PROVISIONED',
        department_id: 'd1',
        assigned_to: 'u1',
        monthly_cost: 500000,
        currency: 'VND',
      },
    ]);
    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([
      {
        id: 'u1',
        username: 'staff01',
        role: 'Staff',
        department_id: 'd1',
        department_name: 'Engineering',
        is_active: true,
      },
    ]);
    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: true,
      total_savings_usd: 0,
      items: [
        {
          id: 'r-exec',
          asset_id: 'o-1',
          recommendation_type: 'RECLAIM_ORPHANED',
          current_monthly_cost: 10,
          estimated_monthly_savings: 10,
          rationale: 'Executed',
          status: 'EXECUTED',
        },
      ],
    });

    render(<AnalyticsPage />);

    expect((await screen.findAllByText('$90.00 USD')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('500,000.00 VND').length).toBeGreaterThan(0);
    expect(screen.getByText(/Đang hiển thị 8 \/ 9 tài sản bất thường/i)).toBeInTheDocument();
    expect(screen.getByText(/\$10\.00 USD \(1 đã thu hồi\)/i)).toBeInTheDocument();
  });

  it('loads signed Metabase embed URL dynamically from analyticsService and refreshes via EmbedToolbar', async () => {
    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: true,
      total_savings_usd: 0,
      items: [],
    });
    vi.mocked(analyticsService.fetchEmbeddedAnalyticsUrl).mockResolvedValueOnce({
      iframeUrl: 'http://localhost:3002/embed/dashboard/backend-signed-jwt#bordered=false&titled=true',
      expiresInSeconds: 600,
      dashboardId: 1,
      source: 'backend',
    });

    render(<AnalyticsPage />);

    const iframe = await screen.findByTitle('ITAsset & FinOps — Cost Analytics');
    expect(iframe).toHaveAttribute(
      'src',
      'http://localhost:3002/embed/dashboard/backend-signed-jwt#bordered=false&titled=true',
    );
    expect(iframe).toHaveClass('min-h-[750px]');
    expect(screen.getByText(/Tự gia hạn token sau 10:00|Tự gia hạn token sau 09:59/i)).toBeInTheDocument();

    fireEvent.load(iframe);
    expect(screen.queryByText(/Đang tải bảng điều khiển Metabase/i)).not.toBeInTheDocument();

    // Refresh via EmbedToolbar button without refreshing page KPI endpoints
    vi.mocked(analyticsService.fetchEmbeddedAnalyticsUrl).mockResolvedValueOnce({
      iframeUrl: 'http://localhost:3002/embed/dashboard/refreshed-jwt#bordered=false&titled=true',
      expiresInSeconds: 600,
      dashboardId: 1,
      source: 'backend',
    });

    fireEvent.click(screen.getByRole('button', { name: /Làm mới dữ liệu/i }));
    await waitFor(() => {
      expect(screen.getByTitle('ITAsset & FinOps — Cost Analytics')).toHaveAttribute(
        'src',
        'http://localhost:3002/embed/dashboard/refreshed-jwt#bordered=false&titled=true',
      );
    });
    expect(analyticsApi.fetchAnalyticsAssets).toHaveBeenCalledTimes(1);
  });

  it('handles 401/500 errors when fetching embed URL and retries cleanly', async () => {
    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: true,
      total_savings_usd: 0,
      items: [],
    });
    const authErr: ApiError = {
      code: 'UNAUTHENTICATED',
      status: 401,
      message: 'Phiên đăng nhập hết hạn.',
    };
    vi.mocked(analyticsService.fetchEmbeddedAnalyticsUrl).mockRejectedValueOnce(authErr);

    render(<AnalyticsPage />);

    expect(await screen.findByText(/Phiên xác thực đã hết hạn \(HTTP 401\)/i)).toBeInTheDocument();
    expect(screen.getByText('Phiên đăng nhập hết hạn.')).toBeInTheDocument();

    vi.mocked(analyticsService.fetchEmbeddedAnalyticsUrl).mockResolvedValueOnce({
      iframeUrl: 'http://localhost:3002/embed/dashboard/recovered-jwt',
      expiresInSeconds: 600,
      dashboardId: 1,
      source: 'backend',
    });

    fireEvent.click(screen.getByRole('button', { name: /Thử kết nối lại/i }));
    const iframe = await screen.findByTitle('ITAsset & FinOps — Cost Analytics');
    expect(iframe).toHaveAttribute('src', 'http://localhost:3002/embed/dashboard/recovered-jwt');
  });

  it('toggles fullscreen and resets cleanly when fullscreenchange fires on ESC', async () => {
    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: true,
      total_savings_usd: 0,
      items: [],
    });
    vi.mocked(analyticsService.fetchEmbeddedAnalyticsUrl).mockResolvedValueOnce({
      iframeUrl: 'http://localhost:3002/embed/dashboard/mock-signed-jwt',
      expiresInSeconds: 600,
      dashboardId: 1,
      source: 'mock',
    });

    render(<AnalyticsPage />);

    const container = await screen.findByTestId('metabase-embed-container');
    const mockIframe = screen.getByTitle('ITAsset & FinOps — Cost Analytics');
    expect(mockIframe).toHaveAttribute('srcdoc');
    expect(mockIframe).not.toHaveAttribute('src');

    const requestFsMock = vi.fn().mockResolvedValue(undefined);
    container.requestFullscreen = requestFsMock;

    fireEvent.click(screen.getByRole('button', { name: /Mở toàn màn hình/i }));
    await waitFor(() => {
      expect(requestFsMock).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByRole('button', { name: /Thoát toàn màn hình/i })).toBeInTheDocument();

    // Simulate user pressing ESC -> browser clears document.fullscreenElement and emits fullscreenchange
    act(() => {
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    expect(await screen.findByRole('button', { name: /Mở toàn màn hình/i })).toBeInTheDocument();
  });
});
