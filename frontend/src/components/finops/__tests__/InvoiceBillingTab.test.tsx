// SPDX-License-Identifier: Apache-2.0
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as invoicesApi from '../../../api/invoices';
import type { InvoiceSummary } from '../../../api/invoices';
import type { ApiError } from '../../../api/types';
import { InvoiceBillingTab } from '../InvoiceBillingTab';

vi.mock('../../../api/invoices', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/invoices')>();
  return {
    ...actual,
    validateInvoice: vi.fn(),
    exportInvoiceXml: vi.fn(),
    generateInvoicePdf: vi.fn(),
    fetchInvoiceDepartments: vi.fn(),
  };
});

const summary: InvoiceSummary = {
  invoice_template_code: '1/001',
  invoice_series: 'C26TDA',
  invoice_number: '0000003',
  lookup_code: 'DXOS-202612-ABCDEF12',
  issue_date: '07/12/2026',
  billing_period: '2026-12',
  billing_period_label: '01/12/2026 – 31/12/2026',
  exchange_rate_vnd: 25000,
  department_id: 'd1',
  department_code: 'FIN',
  department_name: 'Finance',
  lead_name: 'Lead',
  seller_info: { name: 'Seller', tax_code: '0100109106', address: 'HN' },
  buyer_info: { name: 'Finance', tax_code: '0100109106-001', address: '' },
  items: [
    {
      stt: 1,
      asset_id: 'a1',
      asset_tag: 'FIN-VM-01',
      name: 'Finance VM',
      asset_type: 'CLOUD_VM',
      unit: 'Tháng',
      quantity: 1,
      unit_price_vnd: 2_500_000,
      amount_before_tax_vnd: 2_500_000,
      vat_rate: '10%',
      vat_amount_vnd: 250_000,
      total_amount_vnd: 2_750_000,
    },
  ],
  total_before_tax_vnd: 2_500_000,
  total_vat_vnd: 250_000,
  total_payment_vnd: 2_750_000,
  amount_in_words_vi: 'Hai triệu bảy trăm năm mươi nghìn đồng chẵn.',
  audit_hash: 'f'.repeat(64),
  poka_yoke_status: 'POKA_YOKE_VERIFIED',
  signature_status: 'UNSIGNED',
};

const pokaYokeError: ApiError = {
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
          message: 'Tài sản ENG-VM-09 đang ở trạng thái ORPHANED.',
          remediation: 'Thu hồi hoặc bàn giao tài sản trước khi xuất hóa đơn.',
        },
        {
          code: 'PENDING_REQUEST_EXISTS',
          severity: 'ERROR',
          field_or_asset: 'REQ-1',
          message: 'Còn yêu cầu đang chờ duyệt.',
          remediation: 'Duyệt hoặc từ chối yêu cầu.',
        },
      ],
    },
  },
};

function xmlButton() {
  return screen.getByRole('button', { name: /Tải XML QĐ 1450/i });
}
function pdfButton() {
  return screen.getByRole('button', { name: /Xuất PDF/i });
}

describe('InvoiceBillingTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(invoicesApi.fetchInvoiceDepartments).mockResolvedValue([
      { id: 'd1', label: 'FIN — Finance' },
      { id: 'd2', label: 'ENG — Engineering' },
    ]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps XML/PDF locked until Poka-yoke passes, then shows the preview', async () => {
    vi.mocked(invoicesApi.validateInvoice).mockResolvedValueOnce(summary);
    render(<InvoiceBillingTab />);

    expect(await screen.findByRole('option', { name: 'FIN — Finance' })).toBeInTheDocument();
    expect(xmlButton()).toBeDisabled();
    expect(pdfButton()).toBeDisabled();
    expect(screen.getByText(/để xem bảng kê trước khi xuất/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Kỳ tính cước'), { target: { value: '2026-12' } });
    fireEvent.change(screen.getByLabelText('Phòng ban'), { target: { value: 'd1' } });
    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra Poka-yoke/i }));

    expect(await screen.findByText('FIN-VM-01')).toBeInTheDocument();
    expect(invoicesApi.validateInvoice).toHaveBeenCalledWith(
      expect.objectContaining({ billing_period: '2026-12', department_id: 'd1' }),
    );
    expect(screen.getByTestId('invoice-total')).toHaveTextContent('2.750.000');
    expect(screen.getByText('Chưa ký số')).toBeInTheDocument();
    expect(xmlButton()).toBeEnabled();
    expect(pdfButton()).toBeEnabled();

    // Changing a filter re-locks export until validated again.
    fireEvent.change(screen.getByLabelText('Phòng ban'), { target: { value: 'd2' } });
    expect(xmlButton()).toBeDisabled();
    expect(screen.getByText(/Bộ lọc đã thay đổi sau lần kiểm tra/i)).toBeInTheDocument();
  });

  it('opens the Poka-yoke modal with violations on 422 and keeps export locked', async () => {
    vi.mocked(invoicesApi.validateInvoice).mockRejectedValueOnce(pokaYokeError);
    render(<InvoiceBillingTab />);

    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra Poka-yoke/i }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('ORPHANED_ASSET_DETECTED');
    expect(dialog).toHaveTextContent('ENG-VM-09');
    expect(dialog).toHaveTextContent('Thu hồi hoặc bàn giao tài sản trước khi xuất hóa đơn.');
    expect(dialog).toHaveTextContent('PENDING_REQUEST_EXISTS');
    expect(xmlButton()).toBeDisabled();
    expect(pdfButton()).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Đã hiểu' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('downloads the XML as a file after a successful check', async () => {
    vi.mocked(invoicesApi.validateInvoice).mockResolvedValueOnce(summary);
    vi.mocked(invoicesApi.exportInvoiceXml).mockResolvedValueOnce({
      blob: new Blob(['<HDon/>'], { type: 'application/xml' }),
      filename: 'hoadon_qd1450_FIN_2026-12.xml',
      contentHash: summary.audit_hash,
    });
    const createUrl = vi.fn(() => 'blob:mock');
    const revokeUrl = vi.fn();
    Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: revokeUrl });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<InvoiceBillingTab />);
    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra Poka-yoke/i }));
    await waitFor(() => expect(xmlButton()).toBeEnabled());

    fireEvent.click(xmlButton());

    expect(await screen.findByText(/Đã tải hoadon_qd1450_FIN_2026-12.xml/)).toBeInTheDocument();
    expect(createUrl).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeUrl).toHaveBeenCalledWith('blob:mock');
  });

  it('opens the presigned PDF URL and shows server errors without crashing', async () => {
    vi.mocked(invoicesApi.validateInvoice).mockResolvedValue(summary);
    vi.mocked(invoicesApi.generateInvoicePdf)
      .mockResolvedValueOnce({
        invoice_number: '0000003',
        lookup_code: summary.lookup_code,
        bucket: 'invoices',
        object_name: '2026-12/FIN/0000003.pdf',
        download_url: 'https://files.example.com/invoices/2026-12/FIN/0000003.pdf?sig=1',
        expires_in_seconds: 7200,
        audit_hash: summary.audit_hash,
        signature_status: 'UNSIGNED',
      })
      .mockRejectedValueOnce({
        code: 'SERVER_ERROR',
        status: 503,
        message: 'Không thể lưu trữ hóa đơn PDF lúc này. Vui lòng thử lại sau.',
      } satisfies ApiError);
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    render(<InvoiceBillingTab />);
    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra Poka-yoke/i }));
    await waitFor(() => expect(pdfButton()).toBeEnabled());

    fireEvent.click(pdfButton());
    expect(await screen.findByRole('link', { name: 'Mở lại PDF' })).toHaveAttribute(
      'href',
      'https://files.example.com/invoices/2026-12/FIN/0000003.pdf?sig=1',
    );
    expect(openSpy).toHaveBeenCalledWith(
      'https://files.example.com/invoices/2026-12/FIN/0000003.pdf?sig=1',
      '_blank',
      'noopener,noreferrer',
    );

    fireEvent.click(pdfButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('Không thể lưu trữ hóa đơn PDF lúc này');
  });

  it('shows a warning when departments cannot be loaded', async () => {
    vi.mocked(invoicesApi.fetchInvoiceDepartments).mockRejectedValueOnce({
      code: 'FORBIDDEN',
      status: 403,
      message: 'Bạn không có quyền thực hiện thao tác này.',
    } satisfies ApiError);
    render(<InvoiceBillingTab />);
    expect(await screen.findByText('Bạn không có quyền thực hiện thao tác này.')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Toàn hệ thống' })).toBeInTheDocument();
  });
});
