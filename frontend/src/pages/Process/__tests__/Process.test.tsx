// SPDX-License-Identifier: Apache-2.0
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as processApi from '../../../api/processAudit';
import type { ApiError } from '../../../api/types';
import { AuthContext } from '../../../auth/useAuth';
import type { AppRole, AuthContextValue } from '../../../types/auth';
import { Approvals } from '../Approvals';
import { AuditLedger } from '../AuditLedger';
import { StaffOffboard } from '../StaffOffboard';

vi.mock('../../../api/processAudit', () => ({
  fetchApprovalRequests: vi.fn(),
  submitRequestDecision: vi.fn(),
  fetchEmployees: vi.fn(),
  offboardEmployee: vi.fn(),
  fetchAuditTrail: vi.fn(),
  verifyAuditChain: vi.fn(),
}));

function renderWithRoles(ui: React.ReactNode, roles: AppRole[]) {
  const authValue: AuthContextValue = {
    isAuthenticated: true,
    isLoading: false,
    user: { id: 'u1', username: 'tester', fullName: 'Tester', email: 't@corp.vn' },
    roles,
    authError: null,
    login: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
    retryInit: vi.fn().mockResolvedValue(undefined),
    getAccessToken: vi.fn().mockResolvedValue('token'),
  };

  return render(<AuthContext.Provider value={authValue}>{ui}</AuthContext.Provider>);
}

describe('Approvals (Process [P])', () => {
  beforeEach(() => vi.resetAllMocks());

  it('allows Lead to confirm and approve a pending request', async () => {
    vi.mocked(processApi.fetchApprovalRequests).mockResolvedValue([
      {
        id: 'REQ-101',
        requester_name: 'Nguyen Van A',
        department: 'Engineering',
        request_type: 'sandbox',
        requested_specs: { asset_name: 'eng-sb-01', cpu: 0.5, memory_mb: 256, ttl_days: 7 },
        justification: 'Dev test',
        status: 'PENDING',
      },
    ]);
    vi.mocked(processApi.submitRequestDecision).mockResolvedValue({
      id: 'REQ-101',
      request_type: 'sandbox',
      status: 'APPROVED',
    });

    renderWithRoles(<Approvals />, ['Lead']);

    expect(await screen.findByText('REQ-101')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Approve/i }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Xác nhận phê duyệt yêu cầu REQ-101');
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận Approve/i }));

    expect(await screen.findByRole('status')).toHaveTextContent('Đã phê duyệt yêu cầu REQ-101');
    expect(processApi.submitRequestDecision).toHaveBeenCalledWith('REQ-101', { action: 'APPROVE' });
    expect(screen.getAllByText('Đã duyệt').length).toBeGreaterThanOrEqual(2);
  });

  it('allows Lead to reject a pending request with comment and updates status', async () => {
    vi.mocked(processApi.fetchApprovalRequests).mockResolvedValue([
      {
        id: 'REQ-103',
        requester_name: 'Pham Van D',
        request_type: 'sandbox',
        justification: 'Temp test',
        status: 'PENDING',
      },
    ]);
    vi.mocked(processApi.submitRequestDecision).mockResolvedValue({
      id: 'REQ-103',
      request_type: 'sandbox',
      status: 'REJECTED',
    });

    renderWithRoles(<Approvals />, ['Lead']);

    expect(await screen.findByText('REQ-103')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Reject/i }));
    fireEvent.change(screen.getByPlaceholderText(/Nhập lý do từ chối/i), {
      target: { value: 'Vượt ngân sách quý' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận Reject/i }));

    expect(await screen.findByRole('status')).toHaveTextContent('Đã từ chối yêu cầu REQ-103');
    expect(processApi.submitRequestDecision).toHaveBeenCalledWith('REQ-103', {
      action: 'REJECT',
      comment: 'Vượt ngân sách quý',
    });
  });

  it('hides Approve/Reject buttons for Staff role', async () => {
    vi.mocked(processApi.fetchApprovalRequests).mockResolvedValue([
      {
        id: 'REQ-102',
        request_type: 'saas',
        justification: 'Need Figma',
        status: 'PENDING',
      },
    ]);

    renderWithRoles(<Approvals />, ['Staff']);

    expect(await screen.findByText('REQ-102')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Approve/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Reject/i })).not.toBeInTheDocument();
  });
});

describe('StaffOffboard (Process [P])', () => {
  beforeEach(() => vi.resetAllMocks());

  it('requires confirmation dialog and offboards employee via /hr/offboard/{user_id}', async () => {
    vi.mocked(processApi.fetchEmployees).mockResolvedValue([
      {
        id: 'emp-01',
        full_name: 'Tran Van B',
        email: 'b@corp.vn',
        department_name: 'Sales',
        role: 'Staff',
        is_active: true,
        active_asset_count: 2,
      },
    ]);
    vi.mocked(processApi.offboardEmployee).mockResolvedValue({
      status: 'initiated',
      target_user_id: 'emp-01',
      target_username: 'tranvanb',
      audit_hash: 'sha256-offboard-01',
      webhook: { status: 'sent', http_status: 200 },
    });

    renderWithRoles(<StaffOffboard />, ['IT_Admin']);

    expect(await screen.findByText('Tran Van B')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Offboard nhân sự/i }));

    expect(screen.getByRole('dialog')).toHaveTextContent('Xác nhận Offboard nhân sự');
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận Offboard/i }));

    const statusBanner = await screen.findByRole('status');
    expect(statusBanner).toHaveTextContent('initiated');
    expect(statusBanner).toHaveTextContent('tranvanb');
    expect(statusBanner).toHaveTextContent('sha256-offboard-01');
    expect(statusBanner).toHaveTextContent('sent');
    expect(processApi.offboardEmployee).toHaveBeenCalledWith('emp-01', {
      reason: 'HR Offboarding via ITAsset DX-OS Portal',
    });
  });

  it('hides Offboard button for Lead role', async () => {
    vi.mocked(processApi.fetchEmployees).mockResolvedValue([
      {
        id: 'emp-02',
        full_name: 'Le Thi C',
        email: 'c@corp.vn',
        is_active: true,
      },
    ]);

    renderWithRoles(<StaffOffboard />, ['Lead']);
    expect(await screen.findByText('Le Thi C')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Offboard nhân sự/i })).not.toBeInTheDocument();
  });

  it('does not mark employee Offboarded when API fails', async () => {
    vi.mocked(processApi.fetchEmployees).mockResolvedValue([
      {
        id: 'emp-03',
        full_name: 'Hoang Van E',
        email: 'e@corp.vn',
        is_active: true,
        status: 'Active',
      },
    ]);
    const err: ApiError = {
      code: 'SERVER_ERROR',
      status: 500,
      message: 'Keycloak Admin API error',
    };
    vi.mocked(processApi.offboardEmployee).mockRejectedValue(err);

    renderWithRoles(<StaffOffboard />, ['IT_Admin']);
    expect(await screen.findByText('Hoang Van E')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Offboard nhân sự/i }));
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận Offboard/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Keycloak Admin API error');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });
});

describe('AuditLedger (Audit [P])', () => {
  beforeEach(() => vi.resetAllMocks());

  it('shows Verified badge when /audit/verify returns valid: true', async () => {
    vi.mocked(processApi.fetchAuditTrail).mockResolvedValue([
      {
        id: 1,
        created_at: '2026-12-02T10:00:00Z',
        actor_username: 'admin01',
        action: 'ASSET_APPROVED',
        entity_type: 'asset_request',
        entity_id: 'REQ-101',
        current_hash: 'abcdef1234567890abcdef1234567890',
      },
    ]);
    vi.mocked(processApi.verifyAuditChain).mockResolvedValue({
      valid: true,
      total_records: 1,
      broken_ids: [],
    });

    render(<AuditLedger />);
    expect(await screen.findByText('admin01')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Xác minh chuỗi băm toàn vẹn/i }));

    expect(await screen.findByRole('status', {}, { timeout: 3000 })).toHaveTextContent(
      'Hợp lệ 100% (Verified)',
    );
  });

  it('shows red alert with broken_ids when /audit/verify returns valid: false', async () => {
    vi.mocked(processApi.fetchAuditTrail).mockResolvedValue([]);
    vi.mocked(processApi.verifyAuditChain).mockResolvedValue({
      valid: false,
      total_records: 10,
      broken_ids: [9],
    });

    render(<AuditLedger />);
    await waitFor(() => {
      expect(processApi.fetchAuditTrail).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole('button', { name: /Xác minh chuỗi băm toàn vẹn/i }));

    const alert = await screen.findByRole('alert', {}, { timeout: 3000 });
    expect(alert).toHaveTextContent('Cảnh báo: Chuỗi băm SHA-256 không hợp lệ');
    expect(alert).toHaveTextContent('Bản ghi lỗi: 9');
    expect(screen.queryByText(/Hợp lệ 100% \(Verified\)/i)).not.toBeInTheDocument();
  });

  it('shows error and never Verified when /audit/verify fails', async () => {
    vi.mocked(processApi.fetchAuditTrail).mockResolvedValue([]);
    const err: ApiError = {
      code: 'NETWORK_ERROR',
      status: null,
      message: 'Không thể kết nối tới API Gateway.',
    };
    vi.mocked(processApi.verifyAuditChain).mockRejectedValue(err);

    render(<AuditLedger />);
    await waitFor(() => {
      expect(processApi.fetchAuditTrail).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole('button', { name: /Xác minh chuỗi băm toàn vẹn/i }));

    const alert = await screen.findByRole('alert', {}, { timeout: 3000 });
    expect(alert).toHaveTextContent('Không thể kết nối tới API Gateway.');
    expect(screen.queryByText(/Hợp lệ 100% \(Verified\)/i)).not.toBeInTheDocument();
  });
});
