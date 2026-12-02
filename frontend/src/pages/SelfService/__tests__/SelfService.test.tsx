// SPDX-License-Identifier: Apache-2.0
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as selfServiceApi from '../../../api/selfService';
import type { ApiError } from '../../../api/types';
import { MyAssets } from '../MyAssets';
import { RequestForm } from '../RequestForm';

vi.mock('../../../api/selfService', () => ({
  fetchMyAssets: vi.fn(),
  fetchMyRequests: vi.fn(),
  createResourceRequest: vi.fn(),
}));

describe('MyAssets (Test A)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders assets returned from GET /api/v1/assets', async () => {
    vi.mocked(selfServiceApi.fetchMyAssets).mockResolvedValueOnce([
      {
        id: 'ast-1',
        name: 'sandbox-dev-01',
        resource_type: 'sandbox_container',
        specs: { cpu: 0.5, ram_mb: 256 },
        status: 'ACTIVE',
        granted_at: '2026-12-01T10:00:00Z',
        expires_at: '2026-12-08T10:00:00Z',
      },
      {
        id: 'ast-2',
        name: 'GitLab Ultimate',
        resource_type: 'saas_license',
        specs: { plan: '1 Seat' },
        status: 'EXPIRING_SOON',
        granted_at: '2026-11-01T10:00:00Z',
        expires_at: '2026-12-03T10:00:00Z',
      },
    ]);

    render(<MyAssets />);

    expect(await screen.findByText('sandbox-dev-01')).toBeInTheDocument();
    expect(screen.getByText('GitLab Ultimate')).toBeInTheDocument();
    expect(screen.getByText('0.5 vCPU • 256 MB RAM')).toBeInTheDocument();
    expect(screen.getByText('Đang hoạt động')).toBeInTheDocument();
    expect(screen.getByText('Sắp hết hạn')).toBeInTheDocument();
  });

  it('renders error state when GET /api/v1/assets fails', async () => {
    const error: ApiError = {
      code: 'NETWORK_ERROR',
      status: null,
      message: 'Không thể kết nối tới API Gateway (APISIX).',
    };
    vi.mocked(selfServiceApi.fetchMyAssets).mockRejectedValueOnce(error);

    render(<MyAssets />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Không thể kết nối tới API Gateway (APISIX).');
  });
});

describe('RequestForm (Test B: 422 Poka-yoke & Test C: Valid Request)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays red 422 Poka-yoke alert and keeps form values for editing (Test B)', async () => {
    const error422: ApiError = {
      code: 'VALIDATION_ERROR',
      status: 422,
      message: 'Vượt hạn mức: tối đa 0.5 vCPU và thời hạn tối đa 14 ngày',
      details: ['Vượt hạn mức: tối đa 0.5 vCPU và thời hạn tối đa 14 ngày'],
    };
    vi.mocked(selfServiceApi.createResourceRequest).mockRejectedValueOnce(error422);

    render(<RequestForm />);

    fireEvent.change(screen.getByLabelText(/Số vCPU/i), { target: { value: '32' } });
    fireEvent.change(screen.getByLabelText(/Thời hạn sử dụng/i), { target: { value: '90' } });
    fireEvent.change(screen.getByLabelText(/Lý do xin cấp/i), {
      target: { value: 'Test quá hạn mức 32 CPU 90 ngày' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Gửi yêu cầu cấp tài nguyên/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Yêu cầu bị từ chối bởi luật Poka-yoke (HTTP 422)');
    expect(alert).toHaveTextContent('Vượt hạn mức: tối đa 0.5 vCPU và thời hạn tối đa 14 ngày');

    // Form retains entered values so user can adjust and resubmit
    expect(screen.getByLabelText(/Số vCPU/i)).toHaveValue(32);
    expect(screen.getByLabelText(/Thời hạn sử dụng/i)).toHaveValue(90);
    expect(screen.queryByText(/Đã gửi yêu cầu thành công/i)).not.toBeInTheDocument();
  });

  it('submits valid request and shows Chờ phê duyệt status (Test C)', async () => {
    const onCreated = vi.fn();
    vi.mocked(selfServiceApi.createResourceRequest).mockResolvedValueOnce({
      id: 'REQ-2026-001',
      resource_type: 'sandbox_container',
      specs: { cpu: 0.5, ram_mb: 256 },
      ttl_days: 7,
      reason: 'Kiểm thử API Sprint 1',
      status: 'PENDING',
    });

    render(<RequestForm onRequestCreated={onCreated} />);

    fireEvent.change(screen.getByLabelText(/Lý do xin cấp/i), {
      target: { value: 'Kiểm thử API Sprint 1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Gửi yêu cầu cấp tài nguyên/i }));

    const statusBanner = await screen.findByRole('status');
    expect(statusBanner).toHaveTextContent('Đã gửi yêu cầu thành công');
    expect(statusBanner).toHaveTextContent('REQ-2026-001');
    expect(statusBanner).toHaveTextContent('Chờ phê duyệt');

    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledTimes(1);
    });
  });
});
