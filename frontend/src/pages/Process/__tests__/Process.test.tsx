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

describe('Approvals (Test A)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('allows Lead to approve a pending request and updates status from API response', async () => {
    vi.mocked(processApi.fetchApprovalRequests).mockResolvedValueOnce([
      {
        id: 'REQ-101',
        requester_name: 'Nguyen Van A',
        department: 'Engineering',
        resource_type: 'sandbox_container',
        specs: { cpu: 0.5, ram_mb: 256 },
        ttl_days: 7,
        reason: 'Dev test',
        status: 'PENDING',
      },
    ]);
    vi.mocked(processApi.submitRequestDecision).mockResolvedValueOnce({
      id: 'REQ-101',
      resource_type: 'sandbox_container',
      ttl_days: 7,
      reason: 'Dev test',
      status: 'APPROVED',
    });

    renderWithRoles(<Approvals />, ['Lead']);

    expect(await screen.findByText('REQ-101')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Approve/i }));

    expect(await screen.findByRole('status')).toHaveTextContent('Đã phê duyệt yêu cầu REQ-101');
    expect(screen.getAllByText('Đã duyệt').length).toBeGreaterThanOrEqual(2);
  });

  it('hides Approve/Reject buttons for Staff role', async () => {
    vi.mocked(processApi.fetchApprovalRequests).mockResolvedValueOnce([
      {
        id: 'REQ-102',
        resource_type: 'saas_license',
        ttl_days: 14,
        reason: 'Need Figma',
        status: 'PENDING',
      },
    ]);

    renderWithRoles(<Approvals />, ['Staff']);

    expect(await screen.findByText('REQ-102')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Approve/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Reject/i })).not.toBeInTheDocument();
  });
});

describe('StaffOffboard (Test B)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('requires confirmation dialog and updates employee to Offboarded after Backend response', async () => {
    vi.mocked(processApi.fetchEmployees).mockResolvedValueOnce([
      {
        id: 'emp-01',
        full_name: 'Tran Van B',
        email: 'b@corp.vn',
        department: 'Sales',
        role: 'Staff',
        status: 'ACTIVE',
        held_assets_count: 2,
      },
    ]);
    vi.mocked(processApi.offboardEmployee).mockResolvedValueOnce({
      user_id: 'emp-01',
      status: 'Offboarded',
      keycloak_revoked: true,
      orphaned_assets_count: 2,
    });

    renderWithRoles(<StaffOffboard />, ['IT_Admin']);

    expect(await screen.findByText('Tran Van B')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Offboard nhân sự/i }));

    expect(screen.getByRole('dialog')).toHaveTextContent('Xác nhận Offboard nhân sự');
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận Offboard/i }));

    const statusBanner = await screen.findByRole('status');
    expect(statusBanner).toHaveTextContent('Offboarded');
    expect(statusBanner).toHaveTextContent('Đã vô hiệu hóa & thu hồi');
    expect(statusBanner).toHaveTextContent('Tài sản chuyển ORPHANED: 2');
  });

  it('hides Offboard button for Lead role', async () => {
    vi.mocked(processApi.fetchEmployees).mockResolvedValueOnce([
      {
        id: 'emp-02',
        full_name: 'Le Thi C',
        email: 'c@corp.vn',
        status: 'ACTIVE',
      },
    ]);

    renderWithRoles(<StaffOffboard />, ['Lead']);
    expect(await screen.findByText('Le Thi C')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Offboard nhân sự/i })).not.toBeInTheDocument();
  });
});

describe('AuditLedger (Test C)', () => {
  beforeEach(() => vi.resetAllMocks());

  it('shows Verified badge when /audit/verify returns valid: true', async () => {
    vi.mocked(processApi.fetchAuditTrail).mockResolvedValue([
      {
        id: 'aud-1',
        timestamp: '2026-12-02T10:00:00Z',
        actor: 'admin01',
        action: 'ASSET_APPROVED',
        resource: 'REQ-101',
        result: 'SUCCESS',
        current_hash: 'abcdef1234567890abcdef1234567890',
      },
    ]);
    vi.mocked(processApi.verifyAuditChain).mockResolvedValue({
      valid: true,
      total_records: 1,
      verified_records: 1,
    });

    render(<AuditLedger />);
    expect(await screen.findByText('admin01')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Xác minh chuỗi băm toàn vẹn/i }));

    expect(await screen.findByRole('status', {}, { timeout: 3000 })).toHaveTextContent(
      'Hợp lệ 100% (Verified)',
    );
  });

  it('shows red alert and never Verified when /audit/verify returns valid: false', async () => {
    vi.mocked(processApi.fetchAuditTrail).mockResolvedValue([]);
    vi.mocked(processApi.verifyAuditChain).mockResolvedValue({
      valid: false,
      broken_at_id: 'aud-9',
      reason: 'Hash mismatch detected',
    });

    render(<AuditLedger />);
    await waitFor(() => {
      expect(processApi.fetchAuditTrail).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole('button', { name: /Xác minh chuỗi băm toàn vẹn/i }));

    const alert = await screen.findByRole('alert', {}, { timeout: 3000 });
    expect(alert).toHaveTextContent('Cảnh báo: Chuỗi băm SHA-256 không hợp lệ');
    expect(alert).toHaveTextContent('Hash mismatch detected');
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
