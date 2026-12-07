// SPDX-License-Identifier: Apache-2.0
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as invoiceApi from '../../../api/invoices';
import type { InvoiceSummary } from '../../../api/invoices';
import type { ApiError } from '../../../api/types';
import { InvoiceBillingTab } from '../InvoiceBillingTab';
import * as printInvoiceModule from '../printInvoice';

vi.mock('../../../api/invoices', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/invoices')>();
  return {
    ...actual,
    fetchInvoiceDepartments: vi.fn(),
    validateInvoice: vi.fn(),
    exportInvoiceXml: vi.fn(),
    generateInvoicePdf: vi.fn(),
  };
});

const SAMPLE_INVOICE: InvoiceSummary = {
  invoice_template_code: '1/001',
  invoice_series: 'C26TDA',
  invoice_number: '0000001',
  lookup_code: 'DXOS-202612-8F9A2C1B',
  issue_date: '07/12/2026',
  issue_date_iso: '2026-12-07',
  signed_at: '07/12/2026 15:24:00 +07:00',
  billing_period: '2026-12',
  billing_period_label: '01/12/2026 – 31/12/2026',
  payment_method: 'Chuyển khoản / Phân bổ ngân sách nội bộ (Chargeback)',
  currency: 'VND',
  exchange_rate_vnd: 25000,
  department_id: '22222222-2222-2222-2222-222222222222',
  department_code: 'DEPT-ENG-01',
  department_name: 'Trung tâm R&D - Dự án AI Platform',
  lead_name: 'Bùi Thuận',
  seller_info: {
    name: 'HỆ THỐNG QUẢN TRỊ TÀI SẢN & FINOPS DX-OS',
    tax_code: '0100109106',
    address: 'Khu Công nghệ cao Hòa Lạc, Hà Nội',
  },
  buyer_info: {
    name: 'Trung tâm R&D - Dự án AI Platform',
    tax_code: '0100109106-001',
    address: 'Tầng 8, Tòa nhà Công nghệ FITHOU, Hà Nội',
    department_code: 'DEPT-ENG-01',
    lead_name: 'Bùi Thuận',
  },
  items: [
    {
      stt: 1,
      asset_id: 'ast-1',
      asset_tag: 'ENG-VM-01',
      name: 'Thuê máy ảo Cloud VM Standard (4 vCPU, 8GB RAM)',
      asset_type: 'CLOUD_VM',
      unit: 'Tháng',
      quantity: 1,
      unit_price_vnd: 1183080,
      amount_before_tax_vnd: 1183080,
      vat_rate: '10%',
      vat_amount_vnd: 118308,
      total_amount_vnd: 1301388,
    },
    {
      stt: 2,
      asset_id: 'ast-2',
      asset_tag: 'ENG-SAAS-01',
      name: 'Tài khoản bản quyền phần mềm GitHub Enterprise',
      asset_type: 'SAAS_LICENSE',
      unit: 'Tháng',
      quantity: 1,
      unit_price_vnd: 2600000,
      amount_before_tax_vnd: 2600000,
      vat_rate: 'KCT',
      vat_amount_vnd: 0,
      total_amount_vnd: 2600000,
    },
  ],
  taxable_subtotal_vnd: 1183080,
  non_taxable_subtotal_vnd: 2600000,
  total_before_tax_vnd: 3783080,
  total_vat_vnd: 118308,
  total_payment_vnd: 3901388,
  amount_in_words_vi: 'Ba triệu chín trăm lẻ một nghìn ba trăm tám mươi tám đồng chẵn.',
  audit_hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  poka_yoke_status: 'POKA_YOKE_VERIFIED',
  signature_status: 'UNSIGNED',
};

describe('InvoiceBillingTab & PokaYokeAlertModal (P2-07 & P2-08)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(invoiceApi.fetchInvoiceDepartments).mockResolvedValue([
      {
        id: '22222222-2222-2222-2222-222222222222',
        label: 'DEPT-ENG-01 — Trung tâm R&D - Dự án AI Platform',
      },
    ]);
  });

  it('disables Print and PDF export buttons initially before Poka-yoke verification', async () => {
    render(<InvoiceBillingTab />);

    expect(await screen.findByRole('button', { name: /Kiểm tra Poka-yoke/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /In hóa đơn/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Xuất PDF/i })).toBeDisabled();
  });

  it('opens PokaYokeAlertModal on HTTP 422 and keeps XML/PDF buttons locked', async () => {
    const error422: ApiError = {
      code: 'VALIDATION_ERROR',
      status: 422,
      message: 'Chứng từ vi phạm quy tắc kiểm soát Poka-yoke',
      payload: {
        detail: {
          code: 'POKA_YOKE_FAILED',
          message: 'Chứng từ vi phạm quy tắc kiểm soát Poka-yoke',
          violations: [
            {
              code: 'INVALID_TAX_CODE',
              severity: 'ERROR',
              field_or_asset: 'buyer_tax_code',
              message: 'Mã số thuế bên mua 123456789 không hợp lệ.',
              remediation: 'Nhập đúng MST 10 hoặc 13 số.',
            },
            {
              code: 'ORPHANED_ASSET_DETECTED',
              severity: 'ERROR',
              field_or_asset: 'ENG-VM-09',
              message: 'Tài sản ENG-VM-09 đang ở trạng thái ORPHANED.',
              remediation: 'Thu hồi hoặc bàn giao chủ sở hữu mới.',
            },
          ],
        },
      },
    };
    vi.mocked(invoiceApi.validateInvoice).mockRejectedValueOnce(error422);

    render(<InvoiceBillingTab />);
    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra Poka-yoke/i }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Rào chắn Poka-yoke đã chặn xuất chứng từ (HTTP 422)');
    expect(dialog).toHaveTextContent('INVALID_TAX_CODE');
    expect(dialog).toHaveTextContent('ORPHANED_ASSET_DETECTED');
    expect(dialog).toHaveTextContent('ENG-VM-09');
    expect(screen.getByRole('button', { name: /In hóa đơn/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Xuất PDF/i })).toBeDisabled();
  });

  it('renders approved QD 1450 invoice preview, unlocks Print/PDF, and handles MinIO PDF generation', async () => {
    const printSpy = vi.spyOn(printInvoiceModule, 'printInvoiceDocument').mockImplementation(() => {});
    vi.mocked(invoiceApi.validateInvoice).mockResolvedValueOnce(SAMPLE_INVOICE);
    vi.mocked(invoiceApi.generateInvoicePdf).mockResolvedValueOnce({
      invoice_number: '0000001',
      lookup_code: 'DXOS-202612-8F9A2C1B',
      bucket: 'invoices',
      object_name: '2026-12/0000001.pdf',
      download_url: 'http://minio:9000/invoices/2026-12/0000001.pdf?sig=abc',
      expires_in_seconds: 7200,
      audit_hash: SAMPLE_INVOICE.audit_hash,
    });

    render(<InvoiceBillingTab />);
    fireEvent.click(screen.getByRole('button', { name: /Kiểm tra Poka-yoke/i }));

    expect(await screen.findByTestId('poka-yoke-verified-badge')).toHaveTextContent(
      'POKA_YOKE_VERIFIED',
    );
    expect(screen.getByText('HÓA ĐƠN GIÁ TRỊ GIA TĂNG / BẢNG KÊ FINOPS')).toBeInTheDocument();
    expect(screen.getByText('3,901,388 đ')).toBeInTheDocument();
    expect(
      screen.getByText('Ba triệu chín trăm lẻ một nghìn ba trăm tám mươi tám đồng chẵn.'),
    ).toBeInTheDocument();
    expect(screen.getByText('KCT*')).toBeInTheDocument();
    expect(screen.getByText('CHƯA KÝ SỐ')).toBeInTheDocument();
    expect(screen.queryByText('✓ Signature Valid')).not.toBeInTheDocument();
    expect(screen.getByText(new RegExp(SAMPLE_INVOICE.audit_hash))).toBeInTheDocument();

    const printBtn = screen.getByRole('button', { name: /In hóa đơn/i });
    const pdfBtn = screen.getByRole('button', { name: /Xuất PDF/i });
    expect(printBtn).toBeEnabled();
    expect(pdfBtn).toBeEnabled();

    fireEvent.click(printBtn);
    expect(printSpy).toHaveBeenCalledWith(SAMPLE_INVOICE);
    const printableHtml = printInvoiceModule.buildPrintableInvoiceHtml(SAMPLE_INVOICE);
    expect(printableHtml).toContain('TỔNG CỘNG TIỀN THANH TOÁN:');
    expect(printableHtml).toContain('CHƯA KÝ SỐ');
    expect(printableHtml).not.toContain('✓ Signature Valid');
    expect(printableHtml).toContain(SAMPLE_INVOICE.audit_hash);
    expect(printableHtml).not.toContain('FinOps AI Center');
    printSpy.mockRestore();

    fireEvent.click(pdfBtn);
    const openLink = await screen.findByRole('link', { name: /Mở \/ Tải PDF/i });
    expect(openLink).toHaveAttribute(
      'href',
      'http://minio:9000/invoices/2026-12/0000001.pdf?sig=abc',
    );

    // Changing buyer MST invalidates verification and re-locks export buttons
    fireEvent.change(screen.getByLabelText(/MST Bên mua/i), { target: { value: '123456789' } });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /In hóa đơn/i })).toBeDisabled();
      expect(screen.getByRole('button', { name: /Xuất PDF/i })).toBeDisabled();
    });
  });
});
