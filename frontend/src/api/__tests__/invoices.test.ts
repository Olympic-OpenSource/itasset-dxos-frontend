// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../client';
import { API_ENDPOINTS } from '../endpoints';
import {
  exportInvoiceXml,
  extractPokaYokeFailure,
  fetchInvoiceDepartments,
  generateInvoicePdf,
  validateInvoice,
} from '../invoices';
import type { ApiError } from '../types';

vi.mock('../client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const payload = { billing_period: '2026-12', department_id: 'dept-1', exchange_rate_vnd: 25000 };

describe('invoices API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('posts filters to /invoices/validate', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { invoice_number: '0000001' } });
    const result = await validateInvoice(payload);
    expect(apiClient.post).toHaveBeenCalledWith(API_ENDPOINTS.INVOICES_VALIDATE, payload);
    expect(result.invoice_number).toBe('0000001');
  });

  it('returns the XML as a Blob with the server filename and content hash', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: '<?xml version="1.0" encoding="UTF-8"?><HDon />',
      headers: {
        'content-disposition': 'attachment; filename="hoadon_qd1450_ENG_2026-12.xml"',
        'x-invoice-content-hash': 'abc123',
      },
    });
    const file = await exportInvoiceXml(payload);
    expect(apiClient.post).toHaveBeenCalledWith(
      API_ENDPOINTS.INVOICES_EXPORT_XML,
      payload,
      expect.objectContaining({ timeout: 60_000 }),
    );
    expect(file.filename).toBe('hoadon_qd1450_ENG_2026-12.xml');
    expect(file.contentHash).toBe('abc123');
    expect(file.blob.type).toContain('application/xml');
    expect(await file.blob.text()).toContain('<HDon />');
  });

  it('falls back to a period filename when Content-Disposition is not exposed', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: '<HDon/>', headers: {} });
    const file = await exportInvoiceXml(payload);
    expect(file.filename).toBe('hoadon_qd1450_2026-12.xml');
    expect(file.contentHash).toBeNull();
  });

  it('posts to /invoices/generate-pdf', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { download_url: 'https://files.example.com/x.pdf', expires_in_seconds: 7200 },
    });
    const result = await generateInvoicePdf(payload);
    expect(apiClient.post).toHaveBeenCalledWith(API_ENDPOINTS.INVOICES_GENERATE_PDF, payload, {
      timeout: 60_000,
    });
    expect(result.download_url).toBe('https://files.example.com/x.pdf');
  });

  it('derives a unique, sorted department list from /users', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        items: [
          { id: 'u1', username: 'a', role: 'Staff', is_active: true, department_id: 'd2', department_code: 'MKT', department_name: 'Marketing' },
          { id: 'u2', username: 'b', role: 'Staff', is_active: true, department_id: 'd1', department_code: 'ENG', department_name: 'Engineering' },
          { id: 'u3', username: 'c', role: 'Lead', is_active: true, department_id: 'd1', department_code: 'ENG', department_name: 'Engineering' },
          { id: 'u4', username: 'd', role: 'IT_Admin', is_active: true, department_id: null },
        ],
      },
    });
    const departments = await fetchInvoiceDepartments();
    expect(apiClient.get).toHaveBeenCalledWith(API_ENDPOINTS.USERS);
    expect(departments).toEqual([
      { id: 'd1', label: 'ENG — Engineering' },
      { id: 'd2', label: 'MKT — Marketing' },
    ]);
  });

  it('extracts Poka-yoke violations from a normalized 422 error', () => {
    const error: ApiError = {
      code: 'VALIDATION_ERROR',
      status: 422,
      message: 'Chứng từ vi phạm quy tắc kiểm soát Poka-yoke',
      payload: {
        detail: {
          code: 'POKA_YOKE_FAILED',
          message: 'Chứng từ vi phạm quy tắc kiểm soát Poka-yoke',
          violations: [
            {
              code: 'ORPHANED_ASSET_DETECTED',
              severity: 'ERROR',
              field_or_asset: 'ENG-VM-09',
              message: 'Tài sản ENG-VM-09 đang ORPHANED.',
              remediation: 'Thu hồi hoặc bàn giao.',
            },
          ],
        },
      },
    };
    const failure = extractPokaYokeFailure(error);
    expect(failure?.violations).toHaveLength(1);
    expect(failure?.violations[0].field_or_asset).toBe('ENG-VM-09');
  });

  it('ignores 422 errors that are not Poka-yoke failures', () => {
    expect(
      extractPokaYokeFailure({ code: 'VALIDATION_ERROR', status: 422, message: 'x', payload: { detail: [] } }),
    ).toBeNull();
    expect(extractPokaYokeFailure({ code: 'SERVER_ERROR', status: 503, message: 'x' })).toBeNull();
    expect(extractPokaYokeFailure(null)).toBeNull();
  });
});
