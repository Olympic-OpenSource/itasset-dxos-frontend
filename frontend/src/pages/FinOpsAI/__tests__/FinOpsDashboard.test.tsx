// SPDX-License-Identifier: Apache-2.0
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as finopsApi from '../../../api/finops';
import type { ApiError, FinOpsStatusResponse } from '../../../api/types';
import { AuthContext } from '../../../auth/useAuth';
import type { AppRole, AuthContextValue } from '../../../types/auth';
import { FinOpsAIPage } from '../FinOpsAIPage';
import { FinOpsDashboard } from '../FinOpsDashboard';

vi.mock('../../../api/finops', () => ({
  fetchFinOpsStatus: vi.fn(),
  fetchFinOpsRecommendations: vi.fn(),
  triggerFinOpsScan: vi.fn(),
  executeFinOpsRecommendation: vi.fn(),
  sendFinOpsChatMessage: vi.fn(),
}));

function renderDashboard(roles: AppRole[] = ['FinOps']) {
  const authValue: AuthContextValue = {
    isAuthenticated: true,
    isLoading: false,
    user: { id: 'u1', username: 'finops01', fullName: 'FinOps User', email: 'f@corp.vn' },
    roles,
    authError: null,
    login: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
    retryInit: vi.fn().mockResolvedValue(undefined),
    getAccessToken: vi.fn().mockResolvedValue('token'),
  };

  return render(
    <AuthContext.Provider value={authValue}>
      <FinOpsDashboard />
    </AuthContext.Provider>,
  );
}

describe('FinOpsDashboard (NV-16 AI Assistant)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('displays ONLINE status, recommendations, and policy reference', async () => {
    vi.mocked(finopsApi.fetchFinOpsStatus).mockResolvedValue({
      online: true,
      total_savings_usd: 30.0,
      items: [
        {
          id: 'rec-1',
          asset_id: 'ast-2',
          recommendation_type: 'IDLE_TERMINATE',
          current_monthly_cost: 30.0,
          estimated_monthly_savings: 30.0,
          confidence_score: 0.94,
          rationale: 'CPU < 2% for 14 days',
          ai_model: 'qwen2.5:1.5b',
          status: 'OPEN',
        },
      ],
    });

    renderDashboard(['FinOps']);

    expect(await screen.findByText(/ONLINE • Đang hoạt động/i)).toBeInTheDocument();
    expect(screen.getAllByText('$30.00').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('CPU < 2% for 14 days').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Tham chiếu quy chế & ISO 27001/i)).toBeInTheDocument();
  });

  it('displays OFFLINE status cleanly when plugin is inactive', async () => {
    vi.mocked(finopsApi.fetchFinOpsStatus).mockResolvedValue({
      online: false,
      total_savings_usd: 0,
      items: [],
    });

    renderDashboard(['FinOps']);

    expect(await screen.findByText(/OFFLINE • Chưa gắn Plugin/i)).toBeInTheDocument();
    expect(screen.getByText(/Plugin FinOps AI chưa kích hoạt/i)).toBeInTheDocument();
  });

  it('displays ERROR status and clears stale ONLINE when API fails', async () => {
    const err: ApiError = {
      code: 'NETWORK_ERROR',
      status: null,
      message: 'Mất kết nối API Gateway.',
    };
    vi.mocked(finopsApi.fetchFinOpsStatus).mockRejectedValue(err);

    renderDashboard(['FinOps']);

    expect(await screen.findByText(/ERROR • Mất kết nối/i)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Mất kết nối API Gateway.');
  });

  it('executes one-click reclaim after confirmation and updates status to EXECUTED', async () => {
    vi.mocked(finopsApi.fetchFinOpsStatus).mockResolvedValue({
      online: true,
      total_savings_usd: 30.0,
      items: [
        {
          id: 'rec-1',
          asset_id: 'ast-2',
          recommendation_type: 'IDLE_TERMINATE',
          current_monthly_cost: 30.0,
          estimated_monthly_savings: 30.0,
          rationale: 'Idle server',
          status: 'OPEN',
        },
      ],
    });
    vi.mocked(finopsApi.executeFinOpsRecommendation).mockResolvedValue({
      recommendation_id: 'rec-1',
      status: 'EXECUTED',
      asset_id: 'ast-2',
      asset_status: 'REVOKED',
      audit_hash: 'sha256-hash-999',
    });

    renderDashboard(['FinOps']);

    const executeBtn = await screen.findByRole('button', { name: /Thực thi thu hồi 1 chạm/i });
    fireEvent.click(executeBtn);

    expect(screen.getByRole('dialog')).toHaveTextContent('Xác nhận thu hồi tài nguyên');
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận thu hồi/i }));

    const statusBanner = await screen.findByRole('status');
    expect(statusBanner).toHaveTextContent('Đã thực thi thu hồi thành công (EXECUTED)');
    expect(statusBanner).toHaveTextContent('sha256-hash-999');
    expect(finopsApi.executeFinOpsRecommendation).toHaveBeenCalledWith('rec-1');
  });

  it('keeps OPEN status and shows error alert when reclaim fails', async () => {
    vi.mocked(finopsApi.fetchFinOpsStatus).mockResolvedValue({
      online: true,
      total_savings_usd: 30.0,
      items: [
        {
          id: 'rec-1',
          asset_id: 'ast-2',
          recommendation_type: 'IDLE_TERMINATE',
          current_monthly_cost: 30.0,
          estimated_monthly_savings: 30.0,
          rationale: 'Idle server',
          status: 'OPEN',
        },
      ],
    });
    const err: ApiError = {
      code: 'FORBIDDEN',
      status: 403,
      message: 'Only FinOps or IT_Admin can execute FinOps recommendations',
    };
    vi.mocked(finopsApi.executeFinOpsRecommendation).mockRejectedValue(err);

    renderDashboard(['FinOps']);

    fireEvent.click(await screen.findByRole('button', { name: /Thực thi thu hồi 1 chạm/i }));
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận thu hồi/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Only FinOps or IT_Admin can execute FinOps recommendations',
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('hides execute button for Staff role', async () => {
    vi.mocked(finopsApi.fetchFinOpsStatus).mockResolvedValue({
      online: true,
      total_savings_usd: 30.0,
      items: [
        {
          id: 'rec-1',
          asset_id: 'ast-2',
          recommendation_type: 'IDLE_TERMINATE',
          current_monthly_cost: 30.0,
          estimated_monthly_savings: 30.0,
          rationale: 'Idle server',
          status: 'OPEN',
        },
      ],
    });

    renderDashboard(['Staff']);
    expect(await screen.findByText(/ONLINE • Đang hoạt động/i)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Thực thi thu hồi 1 chạm/i }),
    ).not.toBeInTheDocument();
  });

  it('polls status every 3 seconds and cleans up timer on unmount', async () => {
    vi.useFakeTimers();
    vi.mocked(finopsApi.fetchFinOpsStatus).mockResolvedValue({
      online: false,
      total_savings_usd: 0,
      items: [],
    });

    const { unmount } = renderDashboard(['FinOps']);

    await act(async () => {
      await Promise.resolve();
    });
    expect(finopsApi.fetchFinOpsStatus).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(3000);
      await Promise.resolve();
    });
    expect(finopsApi.fetchFinOpsStatus).toHaveBeenCalledTimes(2);

    unmount();

    await act(async () => {
      vi.advanceTimersByTime(6000);
      await Promise.resolve();
    });
    expect(finopsApi.fetchFinOpsStatus).toHaveBeenCalledTimes(2);
  });

  it('triggers Scan Now for FinOps role, parses policy citation, and separates actual savings', async () => {
    vi.mocked(finopsApi.fetchFinOpsStatus).mockResolvedValue({
      online: true,
      total_savings_usd: 100.0,
      items: [
        {
          id: 'rec-idle',
          asset_id: 'ast-1',
          asset_tag: 'az-vm-001',
          asset_name: 'Azure VM 001',
          recommendation_type: 'TERMINATE_IDLE',
          current_monthly_cost: 100.0,
          estimated_monthly_savings: 100.0,
          confidence_score: 0.95,
          rationale:
            'VM CPU < 5% [Verified savings: $100.00/mo | Policy: FINOPS-IDLE-RESOURCES (finops_idle_resources_policy.md - Section 2)]',
          ai_model: 'qwen2.5:1.5b',
          status: 'OPEN',
        },
        {
          id: 'rec-exec',
          asset_id: 'ast-2',
          asset_tag: 'az-vm-021',
          recommendation_type: 'RECLAIM_ORPHANED',
          current_monthly_cost: 80.0,
          estimated_monthly_savings: 80.0,
          confidence_score: 0.99,
          rationale: 'Orphaned asset reclaimed',
          status: 'EXECUTED',
        },
      ],
    });
    vi.mocked(finopsApi.triggerFinOpsScan).mockResolvedValue({
      online: true,
      status: 'completed',
      detected_total: 5,
      created_count: 2,
      skipped_existing_open: 3,
    });

    renderDashboard(['FinOps']);

    expect((await screen.findAllByText('az-vm-001')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('$80.00')).toBeInTheDocument();
    expect(screen.getByText(/1 tài sản đã xác nhận thu hồi/i)).toBeInTheDocument();
    expect(
      screen.getByText('FINOPS-IDLE-RESOURCES (finops_idle_resources_policy.md - Section 2)'),
    ).toBeInTheDocument();

    const scanBtn = screen.getByRole('button', { name: /Quét ngay \(Scan Now\)/i });
    fireEvent.click(scanBtn);

    expect(await screen.findByText(/phát hiện 5 điểm lãng phí, tạo mới 2 đề xuất/i)).toBeInTheDocument();
    expect(finopsApi.triggerFinOpsScan).toHaveBeenCalledTimes(1);
  });

  it('hides Scan Now button for Staff and shows scan error when scan fails', async () => {
    vi.mocked(finopsApi.fetchFinOpsStatus).mockResolvedValue({
      online: true,
      total_savings_usd: 0,
      items: [],
    });

    const { unmount } = renderDashboard(['Staff']);
    expect(await screen.findByText(/ONLINE • Đang hoạt động/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Quét ngay/i })).not.toBeInTheDocument();
    unmount();

    const err: ApiError = {
      code: 'SERVER_ERROR',
      status: 503,
      message: 'FinOps AI plugin is offline',
    };
    vi.mocked(finopsApi.triggerFinOpsScan).mockRejectedValueOnce(err);

    renderDashboard(['FinOps']);
    const scanBtn = await screen.findByRole('button', { name: /Quét ngay \(Scan Now\)/i });
    fireEvent.click(scanBtn);

    expect(await screen.findByRole('alert')).toHaveTextContent('FinOps AI plugin is offline');
  });

  it('shows loading skeleton initially and filters recommendations by status, priority, type, and search', async () => {
    let resolveStatus: ((value: FinOpsStatusResponse) => void) | undefined;
    vi.mocked(finopsApi.fetchFinOpsStatus).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveStatus = resolve;
        }),
    );

    const onAskAssistant = vi.fn();
    render(
      <AuthContext.Provider
        value={{
          isAuthenticated: true,
          isLoading: false,
          user: { id: 'u1', username: 'finops01', fullName: 'FinOps User', email: 'f@corp.vn' },
          roles: ['FinOps'],
          authError: null,
          login: vi.fn().mockResolvedValue(undefined),
          logout: vi.fn().mockResolvedValue(undefined),
          retryInit: vi.fn().mockResolvedValue(undefined),
          getAccessToken: vi.fn().mockResolvedValue('token'),
        }}
      >
        <FinOpsDashboard onAskAssistant={onAskAssistant} />
      </AuthContext.Provider>,
    );

    expect(screen.getByLabelText(/Đang tải tổng quan FinOps AI/i)).toBeInTheDocument();

    resolveStatus?.({
      online: true,
      total_savings_usd: 150.0,
      items: [
        {
          id: 'r1',
          asset_id: 'a1',
          asset_tag: 'az-vm-001',
          asset_name: 'VM Idle 001',
          recommendation_type: 'TERMINATE_IDLE',
          current_monthly_cost: 100,
          estimated_monthly_savings: 100,
          confidence_score: 0.95,
          rationale: 'CPU < 2% for 14 days',
          status: 'OPEN',
        },
        {
          id: 'r2',
          asset_id: 'a2',
          asset_tag: 'SAAS-FIGMA-01',
          asset_name: 'Figma',
          recommendation_type: 'REVOKE_UNUSED_SAAS',
          current_monthly_cost: 50,
          estimated_monthly_savings: 50,
          confidence_score: 0.85,
          rationale: 'Inactive 48 days',
          status: 'OPEN',
        },
        {
          id: 'r3',
          asset_id: 'a3',
          asset_tag: 'az-vm-021',
          asset_name: 'VM Orphan 021',
          recommendation_type: 'RECLAIM_ORPHANED',
          current_monthly_cost: 80,
          estimated_monthly_savings: 80,
          confidence_score: 0.99,
          rationale: 'Offboarded owner',
          status: 'EXECUTED',
        },
      ],
    });

    expect(await screen.findByText(/Hiển thị 3 \/ 3 đề xuất/i)).toBeInTheDocument();
    expect(screen.getByTestId('recommendations-scroll-list')).toHaveClass('max-h-[520px]', 'overflow-y-auto');
    expect(screen.getByText('Summary')).toBeInTheDocument();
    expect(screen.getByText('Impact')).toBeInTheDocument();
    expect(screen.getByText('Evidence')).toBeInTheDocument();
    expect(screen.getByText('Suggested Action')).toBeInTheDocument();

    // Filter by EXECUTED tab
    fireEvent.click(screen.getByRole('button', { name: /Đã xử lý \(1\)/i }));
    expect(screen.getByText(/Hiển thị 1 \/ 3 đề xuất/i)).toBeInTheDocument();

    // Clear filters
    fireEvent.click(screen.getByRole('button', { name: /Xóa lọc/i }));
    expect(screen.getByText(/Hiển thị 3 \/ 3 đề xuất/i)).toBeInTheDocument();

    // Search by asset_tag
    fireEvent.change(screen.getByLabelText(/Tìm kiếm đề xuất AI/i), {
      target: { value: 'SAAS-FIGMA-01' },
    });
    expect(screen.getByText(/Hiển thị 1 \/ 3 đề xuất/i)).toBeInTheDocument();

    // Ask Assistant from Detail Panel
    fireEvent.click(screen.getByRole('button', { name: /Hỏi FinOps Assistant về đề xuất này/i }));
    expect(onAskAssistant).toHaveBeenCalledTimes(1);
  });

  it('toggles floating FinOps Assistant widget from bottom-right button', async () => {
    vi.mocked(finopsApi.fetchFinOpsStatus).mockResolvedValueOnce({
      online: true,
      total_savings_usd: 0,
      items: [],
    });

    const authValue: AuthContextValue = {
      isAuthenticated: true,
      isLoading: false,
      user: { id: 'u1', username: 'finops01', fullName: 'FinOps User', email: 'f@corp.vn' },
      roles: ['FinOps'],
      authError: null,
      login: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn().mockResolvedValue(undefined),
      retryInit: vi.fn().mockResolvedValue(undefined),
      getAccessToken: vi.fn().mockResolvedValue('token'),
    };

    render(
      <AuthContext.Provider value={authValue}>
        <FinOpsAIPage />
      </AuthContext.Provider>,
    );

    const launcher = await screen.findByRole('button', { name: /Mở FinOps Assistant/i });
    expect(screen.queryByRole('dialog', { name: 'FinOps Assistant' })).not.toBeInTheDocument();

    fireEvent.click(launcher);
    expect(screen.getByRole('dialog', { name: 'FinOps Assistant' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Đóng cửa sổ FinOps Assistant/i }));
    expect(screen.queryByRole('dialog', { name: 'FinOps Assistant' })).not.toBeInTheDocument();
  });
});
