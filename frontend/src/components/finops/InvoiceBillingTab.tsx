// SPDX-License-Identifier: Apache-2.0
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  errorMessage,
  extractPokaYokeFailure,
  fetchInvoiceDepartments,
  generateInvoicePdf,
  type GeneratePdfResult,
  type InvoiceDepartmentOption,
  type InvoiceFilterPayload,
  type InvoiceSummary,
  type PokaYokeViolation,
  validateInvoice,
} from '../../api/invoices';
import { PokaYokeAlertModal } from './PokaYokeAlertModal';
import { printInvoiceDocument } from './printInvoice';

function getCurrentYearMonth(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function formatVnd(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(safe);
}

export function InvoiceBillingTab() {
  const [departments, setDepartments] = useState<InvoiceDepartmentOption[]>([]);
  const [billingPeriod, setBillingPeriod] = useState<string>(getCurrentYearMonth);
  const [departmentId, setDepartmentId] = useState<string>('');
  const [sellerName, setSellerName] = useState('HỆ THỐNG QUẢN TRỊ TÀI SẢN & FINOPS DX-OS');
  const [sellerTaxCode, setSellerTaxCode] = useState('0100109106');
  const [sellerAddress, setSellerAddress] = useState('Khu Công nghệ cao Hòa Lạc, Hà Nội');
  const [buyerName, setBuyerName] = useState('Trung tâm R&D - Dự án AI Platform');
  const [buyerTaxCode, setBuyerTaxCode] = useState('0100109106-001');
  const [buyerAddress, setBuyerAddress] = useState('Tầng 8, Tòa nhà Công nghệ FITHOU, Hà Nội');

  const [isVerified, setIsVerified] = useState(false);
  const [invoiceSummary, setInvoiceSummary] = useState<InvoiceSummary | null>(null);
  const [violations, setViolations] = useState<PokaYokeViolation[]>([]);
  const [isAlertOpen, setIsAlertOpen] = useState(false);

  const [isValidating, setIsValidating] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [pdfResult, setPdfResult] = useState<GeneratePdfResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchInvoiceDepartments()
      .then((list) => {
        if (!cancelled) {
          setDepartments(list);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDepartments([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const invalidateVerification = () => {
    setIsVerified(false);
    setPdfResult(null);
    setGeneralError(null);
  };

  const buildPayload = (): InvoiceFilterPayload => ({
    billing_period: billingPeriod,
    department_id: departmentId || null,
    seller_tax_code: sellerTaxCode.trim(),
    seller_name: sellerName.trim(),
    seller_address: sellerAddress.trim(),
    buyer_tax_code: buyerTaxCode.trim(),
    buyer_name: buyerName.trim(),
    buyer_address: buyerAddress.trim(),
    exchange_rate_vnd: 25000,
  });

  const handleValidate = async () => {
    setIsValidating(true);
    setGeneralError(null);
    setPdfResult(null);
    try {
      const data = await validateInvoice(buildPayload());
      setInvoiceSummary(data);
      setIsVerified(true);
      setViolations([]);
      setIsAlertOpen(false);
    } catch (err: unknown) {
      setIsVerified(false);
      const failure = extractPokaYokeFailure(err);
      if (failure && failure.violations.length > 0) {
        setViolations(failure.violations);
        setIsAlertOpen(true);
      } else {
        setGeneralError(
          errorMessage(err, 'Không thể kiểm tra dữ liệu hóa đơn FinOps. Vui lòng thử lại.'),
        );
      }
    } finally {
      setIsValidating(false);
    }
  };

  const handlePrintInvoice = () => {
    if (!isVerified || !invoiceSummary) return;
    printInvoiceDocument(invoiceSummary);
  };

  const handleGeneratePdf = async () => {
    if (!isVerified || !invoiceSummary) return;
    setIsGeneratingPdf(true);
    setGeneralError(null);
    try {
      const result = await generateInvoicePdf(buildPayload());
      setPdfResult(result);
    } catch (err: unknown) {
      const failure = extractPokaYokeFailure(err);
      if (failure && failure.violations.length > 0) {
        setIsVerified(false);
        setViolations(failure.violations);
        setIsAlertOpen(true);
      } else {
        setGeneralError(errorMessage(err, 'Không thể kết xuất PDF lên MinIO.'));
      }
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Control Panel */}
      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-xs print:hidden">
        <div className="flex flex-col gap-3 border-b border-[var(--color-border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">
              Đối soát &amp; Xuất Hóa đơn FinOps chuẩn QĐ 1450/QĐ-TCT
            </h2>
            <p className="mt-0.5 text-sm text-[var(--color-text-secondary)]">
              Kiểm duyệt rào chắn Poka-yoke trước khi in hóa đơn và lưu trữ PDF bất biến trên MinIO.
            </p>
          </div>
          {isVerified ? (
            <span
              data-testid="poka-yoke-verified-badge"
              className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              POKA_YOKE_VERIFIED
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
              Chưa kiểm duyệt Poka-yoke
            </span>
          )}
        </div>

        {/* Filter & Party Form */}
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">
              Kỳ tính cước (Tháng/Năm)
            </span>
            <input
              type="month"
              value={billingPeriod}
              onChange={(e) => {
                setBillingPeriod(e.target.value);
                invalidateVerification();
              }}
              className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">
              Phòng ban (Cost Center)
            </span>
            <select
              value={departmentId}
              onChange={(e) => {
                const nextId = e.target.value;
                setDepartmentId(nextId);
                const selected = departments.find((d) => d.id === nextId);
                if (selected) {
                  const parts = selected.label.split(' — ');
                  setBuyerName(parts[1] ?? selected.label);
                } else {
                  setBuyerName('Toàn hệ thống ITAsset DX-OS');
                }
                invalidateVerification();
              }}
              className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
            >
              <option value="">Tất cả phòng ban</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">
              MST Bên bán
            </span>
            <input
              type="text"
              value={sellerTaxCode}
              onChange={(e) => {
                setSellerTaxCode(e.target.value);
                invalidateVerification();
              }}
              placeholder="0100109106"
              className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 font-mono text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">
              MST Bên mua (10 hoặc 13 số)
            </span>
            <input
              type="text"
              value={buyerTaxCode}
              onChange={(e) => {
                setBuyerTaxCode(e.target.value);
                invalidateVerification();
              }}
              placeholder="0100109106-001"
              className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 font-mono text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
            />
          </label>

          <label className="block md:col-span-2">
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">
              Tên đơn vị sử dụng (Bên mua)
            </span>
            <input
              type="text"
              value={buyerName}
              onChange={(e) => {
                setBuyerName(e.target.value);
                invalidateVerification();
              }}
              className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
            />
          </label>

          <label className="block md:col-span-2">
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">
              Địa chỉ đơn vị sử dụng
            </span>
            <input
              type="text"
              value={buyerAddress}
              onChange={(e) => {
                setBuyerAddress(e.target.value);
                invalidateVerification();
              }}
              className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
            />
          </label>
        </div>

        {/* Hidden/Advanced Seller Info (kept editable if needed via state) */}
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">
              Tên đơn vị cấp phát (Bên bán)
            </span>
            <input
              type="text"
              value={sellerName}
              onChange={(e) => {
                setSellerName(e.target.value);
                invalidateVerification();
              }}
              className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[var(--color-text-secondary)]">
              Địa chỉ bên bán
            </span>
            <input
              type="text"
              value={sellerAddress}
              onChange={(e) => {
                setSellerAddress(e.target.value);
                invalidateVerification();
              }}
              className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none"
            />
          </label>
        </div>

        {/* 3-Button Action Toolbar */}
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--color-border)] pt-4">
          <button
            type="button"
            onClick={() => void handleValidate()}
            disabled={isValidating}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)] disabled:opacity-60"
          >
            {isValidating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            Kiểm tra Poka-yoke
          </button>

          <button
            type="button"
            onClick={handlePrintInvoice}
            disabled={!isVerified || !invoiceSummary}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-muted)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Printer className="h-4 w-4 text-[var(--color-primary)]" />
            In hóa đơn
          </button>

          <button
            type="button"
            onClick={() => void handleGeneratePdf()}
            disabled={!isVerified || !invoiceSummary || isGeneratingPdf}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-muted)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isGeneratingPdf ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileText className="h-4 w-4 text-emerald-600" />
            )}
            Xuất PDF (MinIO)
          </button>
        </div>

        {/* Status Notifications */}
        {generalError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-[var(--color-danger-soft)] p-3.5 text-sm text-[var(--color-danger)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{generalError}</span>
          </div>
        )}

        {pdfResult && (
          <div
            role="status"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900"
          >
            <div>
              <p className="font-semibold">
                Đã lưu hóa đơn PDF lên MinIO bucket <code>{pdfResult.bucket}</code> (
                <code>{pdfResult.object_name}</code>)
              </p>
              <p className="mt-0.5 text-emerald-700">
                Presigned URL có hiệu lực trong{' '}
                {pdfResult.expires_in_seconds >= 3600
                  ? `${Math.round(pdfResult.expires_in_seconds / 3600)} giờ`
                  : `${Math.max(1, Math.round(pdfResult.expires_in_seconds / 60))} phút`}
                .
              </p>
            </div>
            <a
              href={pdfResult.download_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Mở / Tải PDF
            </a>
          </div>
        )}
      </section>

      {/* Invoice Preview Sheet (Exact 7-Section Approved Template) */}
      {invoiceSummary ? (
        <section
          aria-label="Bản xem trước Hóa đơn FinOps QĐ 1450"
          className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-sm sm:p-8 print:max-w-none print:border-0 print:p-0 print:shadow-none"
        >
          {/* 1. Header */}
          <div className="border-b-2 border-blue-600 pb-4 text-center">
            <h3 className="text-lg font-bold tracking-wide text-blue-700 sm:text-xl">
              HÓA ĐƠN GIÁ TRỊ GIA TĂNG / BẢNG KÊ FINOPS
            </h3>
            <p className="mt-1 text-sm text-slate-800">
              Mẫu số: <strong>{invoiceSummary.invoice_template_code}</strong> | Ký hiệu:{' '}
              <strong>{invoiceSummary.invoice_series}</strong> | Số:{' '}
              <strong>{invoiceSummary.invoice_number}</strong>
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Ngày lập: <strong>{invoiceSummary.issue_date}</strong> | Kỳ tính cước:{' '}
              <strong>{invoiceSummary.billing_period_label}</strong>
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-700">
              <span>
                Mã tra cứu: <strong className="font-mono">{invoiceSummary.lookup_code}</strong>
              </span>
              <span className="text-slate-300">|</span>
              <span className="inline-flex items-center rounded-full border border-emerald-400 bg-emerald-50 px-3 py-0.5 text-xs font-semibold text-emerald-700">
                ✓ Đã kiểm duyệt Poka-yoke (Nội bộ)
              </span>
            </div>
          </div>

          {/* 2. 2-Column Seller / Buyer Info */}
          <div className="mt-5 grid grid-cols-1 gap-5 text-xs leading-6 sm:grid-cols-2">
            <div>
              <p className="font-bold uppercase text-slate-900">ĐƠN VỊ CẤP PHÁT (BÊN BÁN):</p>
              <p className="font-medium text-slate-900">{invoiceSummary.seller_info.name}</p>
              <p>
                MST: <strong className="font-mono">{invoiceSummary.seller_info.tax_code}</strong>
              </p>
              <p>Địa chỉ: {invoiceSummary.seller_info.address}</p>
            </div>

            <div>
              <p className="font-bold uppercase text-slate-900">ĐƠN VỊ SỬ DỤNG (BÊN MUA):</p>
              <p className="font-medium text-slate-900">{invoiceSummary.buyer_info.name}</p>
              <p>
                MST đơn vị:{' '}
                <strong className="font-mono">{invoiceSummary.buyer_info.tax_code}</strong> | Mã
                phòng ban: <strong className="font-mono">{invoiceSummary.department_code}</strong>
              </p>
              <p>Địa chỉ: {invoiceSummary.buyer_info.address || 'Chưa cập nhật'}</p>
              <p>
                Người phụ trách (Lead): <strong>{invoiceSummary.lead_name}</strong>
              </p>
            </div>
          </div>

          {/* 3. Payment Bar */}
          <div className="mt-4 border-l-4 border-blue-600 bg-slate-50 px-4 py-2.5 text-xs text-slate-800">
            <strong>Hình thức thanh toán:</strong>{' '}
            {invoiceSummary.payment_method ||
              'Chuyển khoản / Phân bổ ngân sách nội bộ (Chargeback)'}{' '}
            &nbsp;|&nbsp; <strong>Đơn vị tiền tệ:</strong> {invoiceSummary.currency || 'VND'}
          </div>

          {/* 4. 7-Column Service Table */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="border border-slate-300 px-2.5 py-2 text-center font-semibold">
                    STT
                  </th>
                  <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
                    Tên dịch vụ / Tài nguyên Cloud
                  </th>
                  <th className="border border-slate-300 px-2.5 py-2 text-center font-semibold">
                    ĐVT
                  </th>
                  <th className="border border-slate-300 px-2.5 py-2 text-center font-semibold">
                    SL
                  </th>
                  <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
                    Đơn giá (VND)
                  </th>
                  <th className="border border-slate-300 px-2.5 py-2 text-center font-semibold">
                    Thuế
                  </th>
                  <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
                    Thành tiền (VND)
                  </th>
                </tr>
              </thead>
              <tbody>
                {invoiceSummary.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="border border-slate-300 px-3 py-4 text-center italic text-slate-500"
                    >
                      Không có phát sinh chi phí tài nguyên trong kỳ đối soát này.
                    </td>
                  </tr>
                ) : (
                  invoiceSummary.items.map((item) => (
                    <tr key={item.asset_id} className="hover:bg-slate-50/70">
                      <td className="border border-slate-300 px-2.5 py-2 text-center">{item.stt}</td>
                      <td className="border border-slate-300 px-3 py-2">
                        <div className="font-medium text-slate-900">{item.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {item.asset_tag} • {item.asset_type}
                        </div>
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-center">
                        {item.unit}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-center">
                        {item.quantity}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                        {formatVnd(item.unit_price_vnd)}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-center font-medium">
                        {item.vat_rate === 'KCT' ? 'KCT*' : item.vat_rate}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                        {formatVnd(item.amount_before_tax_vnd)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <p className="mt-1.5 text-[11px] italic text-slate-500">
              *KCT: Dịch vụ phần mềm không chịu thuế GTGT theo quy định pháp luật hiện hành.
            </p>
          </div>

          {/* 5. Right-Aligned 4-Row Totals + Words */}
          <div className="mt-5 flex justify-end">
            <div className="w-full max-w-sm space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-slate-700">
                <span>Tổng tiền dịch vụ chịu thuế (10%):</span>
                <span className="font-mono font-medium">
                  {formatVnd(
                    invoiceSummary.taxable_subtotal_vnd ??
                      invoiceSummary.items
                        .filter((i) => i.vat_rate !== 'KCT')
                        .reduce((acc, i) => acc + i.amount_before_tax_vnd, 0),
                  )}{' '}
                  đ
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-700">
                <span>Tiền thuế GTGT (10%):</span>
                <span className="font-mono font-medium">
                  {formatVnd(invoiceSummary.total_vat_vnd)} đ
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-700">
                <span>Dịch vụ không chịu thuế (KCT):</span>
                <span className="font-mono font-medium">
                  {formatVnd(
                    invoiceSummary.non_taxable_subtotal_vnd ??
                      invoiceSummary.items
                        .filter((i) => i.vat_rate === 'KCT')
                        .reduce((acc, i) => acc + i.amount_before_tax_vnd, 0),
                  )}{' '}
                  đ
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-800 pt-2 text-sm font-bold text-blue-800">
                <span>TỔNG CỘNG TIỀN THANH TOÁN:</span>
                <span className="font-mono">{formatVnd(invoiceSummary.total_payment_vnd)} đ</span>
              </div>
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-800">
            <strong>Số tiền viết bằng chữ:</strong>{' '}
            <em className="italic">{invoiceSummary.amount_in_words_vi}</em>
          </p>

          {/* 6. 2-Column Signature Block */}
          <div className="mt-6 grid grid-cols-1 gap-6 border-t border-slate-200 pt-5 text-center text-xs sm:grid-cols-2">
            <div className="flex flex-col justify-between">
              <div>
                <p className="font-bold uppercase text-slate-900">ĐƠN VỊ THỤ HƯỞNG XÁC NHẬN</p>
                <p className="mt-0.5 italic text-slate-500">
                  (Trưởng bộ phận / Lead ký, ghi rõ họ tên)
                </p>
              </div>
              <p className="mt-12 font-bold text-slate-900">{invoiceSummary.lead_name}</p>
            </div>

            <div>
              <p className="font-bold uppercase text-slate-900">
                ĐƠN VỊ CẤP PHÁT (BẢNG KÊ NỘI BỘ)
              </p>
              <p className="mt-0.5 italic text-slate-500">(Chưa thực hiện ký số điện tử CA/Token)</p>
              <div className="mx-auto mt-3 max-w-xs rounded-md border border-amber-400 bg-amber-50/80 px-3.5 py-2.5 text-left text-[11px] leading-5 text-amber-900">
                <p className="font-bold text-amber-800">CHƯA KÝ SỐ</p>
                <p>Đơn vị phát hành: HỆ THỐNG ITASSET &amp; FINOPS DX-OS</p>
                <p>Ngày lập: {invoiceSummary.signed_at || invoiceSummary.issue_date}</p>
              </div>
            </div>
          </div>

          {/* 7. Dashed Audit Trail Box */}
          <div className="mt-6 rounded-md border border-dashed border-slate-400 bg-slate-50 px-4 py-3 font-mono text-[11px] leading-5 text-slate-700">
            <p className="font-bold text-slate-800">THÔNG TIN KIỂM TOÁN BẤT BIẾN (AUDIT TRAIL):</p>
            <p>• Chuẩn dữ liệu: QĐ 1450/QĐ-TCT (XML Schema v2.0.0)</p>
            <p className="break-all">• SHA-256 Chain Hash: {invoiceSummary.audit_hash}</p>
          </div>
        </section>
      ) : (
        <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 px-6 py-10 text-center text-sm text-[var(--color-text-secondary)]">
          Chọn Kỳ tính cước, Phòng ban và bấm <strong>Kiểm tra Poka-yoke</strong> để tạo bản xem
          trước Hóa đơn FinOps chuẩn QĐ 1450/QĐ-TCT.
        </div>
      )}

      {/* Poka-yoke 422 Alert Modal */}
      <PokaYokeAlertModal
        isOpen={isAlertOpen}
        violations={violations}
        onClose={() => setIsAlertOpen(false)}
        onRetryValidate={() => void handleValidate()}
      />
    </div>
  );
}
