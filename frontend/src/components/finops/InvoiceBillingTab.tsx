// SPDX-License-Identifier: Apache-2.0
import { FileCode2, FileText, Loader2, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  type GeneratePdfResult,
  type InvoiceDepartmentOption,
  type InvoiceFilterPayload,
  type InvoiceSummary,
  type PokaYokeFailure,
  errorMessage,
  exportInvoiceXml,
  extractPokaYokeFailure,
  fetchInvoiceDepartments,
  generateInvoicePdf,
  validateInvoice,
} from '../../api/invoices';
import { PokaYokeAlertModal } from './PokaYokeAlertModal';

type BusyAction = 'validate' | 'xml' | 'pdf' | null;

const vnd = new Intl.NumberFormat('vi-VN');

function currentBillingPeriod(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

const inputClass =
  'w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none';
const secondaryButton =
  'inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)] disabled:cursor-not-allowed disabled:opacity-50';
const primaryButton =
  'inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50';

export function InvoiceBillingTab() {
  const [billingPeriod, setBillingPeriod] = useState(() => currentBillingPeriod());
  const [departmentId, setDepartmentId] = useState('');
  const [sellerTaxCode, setSellerTaxCode] = useState('0100109106');
  const [buyerTaxCode, setBuyerTaxCode] = useState('0100109106-001');
  const [exchangeRate, setExchangeRate] = useState('25000');

  const [departments, setDepartments] = useState<InvoiceDepartmentOption[]>([]);
  const [departmentsError, setDepartmentsError] = useState<string | null>(null);

  const [preview, setPreview] = useState<InvoiceSummary | null>(null);
  const [verifiedKey, setVerifiedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState<BusyAction>(null);
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<PokaYokeFailure | null>(null);
  const [pdfResult, setPdfResult] = useState<GeneratePdfResult | null>(null);
  const [xmlNotice, setXmlNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchInvoiceDepartments()
      .then((items) => {
        if (!cancelled) setDepartments(items);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setDepartmentsError(errorMessage(err, 'Không tải được danh sách phòng ban.'));
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const payload = useMemo<InvoiceFilterPayload>(() => {
    const rate = Number(exchangeRate);
    return {
      billing_period: billingPeriod,
      department_id: departmentId || null,
      seller_tax_code: sellerTaxCode.trim(),
      buyer_tax_code: buyerTaxCode.trim(),
      exchange_rate_vnd: Number.isFinite(rate) && rate > 0 ? rate : 25000,
    };
  }, [billingPeriod, departmentId, sellerTaxCode, buyerTaxCode, exchangeRate]);

  const payloadKey = useMemo(() => JSON.stringify(payload), [payload]);
  // Export stays locked until Poka-yoke passed for exactly the current filters.
  const exportUnlocked = preview !== null && verifiedKey === payloadKey;
  const periodValid = /^\d{4}-(0[1-9]|1[0-2])$/.test(billingPeriod);

  const handleFailure = useCallback((err: unknown, fallback: string) => {
    const pokaYoke = extractPokaYokeFailure(err);
    if (pokaYoke) {
      setFailure(pokaYoke);
      setVerifiedKey(null);
      setPreview(null);
      return;
    }
    setError(errorMessage(err, fallback));
  }, []);

  const resetMessages = () => {
    setError(null);
    setXmlNotice(null);
  };

  const handleValidate = async () => {
    resetMessages();
    setPdfResult(null);
    setBusy('validate');
    try {
      const summary = await validateInvoice(payload);
      setPreview(summary);
      setVerifiedKey(payloadKey);
    } catch (err) {
      setPreview(null);
      setVerifiedKey(null);
      handleFailure(err, 'Không kiểm tra được dữ liệu hóa đơn.');
    } finally {
      setBusy(null);
    }
  };

  const handleExportXml = async () => {
    if (!exportUnlocked) return;
    resetMessages();
    setBusy('xml');
    try {
      const file = await exportInvoiceXml(payload);
      downloadBlob(file.blob, file.filename);
      setXmlNotice(`Đã tải ${file.filename}.`);
    } catch (err) {
      handleFailure(err, 'Không xuất được XML.');
    } finally {
      setBusy(null);
    }
  };

  const handleExportPdf = async () => {
    if (!exportUnlocked) return;
    resetMessages();
    setBusy('pdf');
    try {
      const result = await generateInvoicePdf(payload);
      setPdfResult(result);
      window.open(result.download_url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      handleFailure(err, 'Không xuất được PDF.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
        <h2 className="text-sm font-semibold text-[var(--color-text)]">Bộ lọc kỳ đối soát</h2>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          Chi phí lấy từ <code>assets.monthly_cost</code> của tài sản đang hoạt động (cùng nguồn với
          biểu đồ chi phí Metabase); kỳ tính cước là nhãn trên chứng từ.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-xs font-medium text-[var(--color-text-secondary)]">
            Kỳ (tháng/năm)
            <input
              type="month"
              aria-label="Kỳ tính cước"
              value={billingPeriod}
              onChange={(e) => setBillingPeriod(e.target.value)}
              className={`mt-1 ${inputClass}`}
            />
          </label>
          <label className="text-xs font-medium text-[var(--color-text-secondary)]">
            Phòng ban
            <select
              aria-label="Phòng ban"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className={`mt-1 ${inputClass}`}
            >
              <option value="">Toàn hệ thống</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-[var(--color-text-secondary)]">
            MST bên bán
            <input
              aria-label="MST bên bán"
              value={sellerTaxCode}
              onChange={(e) => setSellerTaxCode(e.target.value)}
              className={`mt-1 font-mono ${inputClass}`}
            />
          </label>
          <label className="text-xs font-medium text-[var(--color-text-secondary)]">
            MST bên mua
            <input
              aria-label="MST bên mua"
              value={buyerTaxCode}
              onChange={(e) => setBuyerTaxCode(e.target.value)}
              className={`mt-1 font-mono ${inputClass}`}
            />
          </label>
          <label className="text-xs font-medium text-[var(--color-text-secondary)]">
            Tỷ giá USD→VND
            <input
              type="number"
              min={1}
              aria-label="Tỷ giá USD sang VND"
              value={exchangeRate}
              onChange={(e) => setExchangeRate(e.target.value)}
              className={`mt-1 ${inputClass}`}
            />
          </label>
        </div>
        {departmentsError && (
          <p className="mt-2 text-xs text-[var(--color-warning)]">{departmentsError}</p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleValidate()}
            disabled={busy !== null || !periodValid}
            className={primaryButton}
          >
            {busy === 'validate' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            Kiểm tra Poka-yoke
          </button>
          <button
            type="button"
            onClick={() => void handleExportXml()}
            disabled={busy !== null || !exportUnlocked}
            className={secondaryButton}
            title={exportUnlocked ? undefined : 'Cần kiểm tra Poka-yoke đạt cho bộ lọc hiện tại'}
          >
            {busy === 'xml' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileCode2 className="h-4 w-4" />}
            Tải XML QĐ 1450
          </button>
          <button
            type="button"
            onClick={() => void handleExportPdf()}
            disabled={busy !== null || !exportUnlocked}
            className={secondaryButton}
            title={exportUnlocked ? undefined : 'Cần kiểm tra Poka-yoke đạt cho bộ lọc hiện tại'}
          >
            {busy === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            Xuất PDF
          </button>
        </div>
        {!exportUnlocked && preview && (
          <p className="mt-2 text-xs text-[var(--color-warning)]">
            Bộ lọc đã thay đổi sau lần kiểm tra. Chạy lại Kiểm tra Poka-yoke để mở khóa xuất chứng từ.
          </p>
        )}
      </section>

      {error && (
        <div role="alert" className="rounded-lg border border-[var(--color-danger)] bg-[var(--color-danger-soft)] p-3 text-sm text-[var(--color-danger)]">
          {error}
        </div>
      )}
      {xmlNotice && (
        <div role="status" className="rounded-lg border border-[var(--color-success)] bg-[var(--color-success-soft)] p-3 text-sm text-[var(--color-success)]">
          {xmlNotice}
        </div>
      )}
      {pdfResult && (
        <div role="status" className="rounded-lg border border-[var(--color-success)] bg-[var(--color-success-soft)] p-3 text-sm text-[var(--color-text)]">
          Đã lưu PDF hóa đơn số <strong>{pdfResult.invoice_number}</strong>.{' '}
          <a href={pdfResult.download_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--color-primary)] underline">
            Mở lại PDF
          </a>{' '}
          (liên kết hết hạn sau {Math.round(pdfResult.expires_in_seconds / 3600)} giờ).
        </div>
      )}

      {busy === 'validate' && !preview && (
        <div className="h-40 animate-pulse rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)]" />
      )}

      {!preview && busy !== 'validate' && (
        <div className="rounded-xl border border-dashed border-[var(--color-border)] p-8 text-center text-sm text-[var(--color-text-secondary)]">
          Chọn kỳ và phòng ban, rồi bấm <strong>Kiểm tra Poka-yoke</strong> để xem bảng kê trước khi xuất.
        </div>
      )}

      {preview && (
        <section
          aria-label="Bản xem trước bảng kê"
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--color-text)]">
                Bảng kê {preview.department_name} · {preview.billing_period_label}
              </h2>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                Ký hiệu {preview.invoice_template_code} / {preview.invoice_series} · Số dự kiến{' '}
                {preview.invoice_number} · Mã tra cứu <span className="font-mono">{preview.lookup_code}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full bg-[var(--color-success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-success)]">
                Poka-yoke: đạt
              </span>
              <span className="rounded-full bg-[var(--color-warning-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-warning)]">
                Chưa ký số
              </span>
            </div>
          </div>

          {preview.items.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--color-text-secondary)]">
              Không có tài sản đang hoạt động trong phạm vi này: bảng kê trống.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[var(--color-text-muted)]">
                  <tr className="border-b border-[var(--color-border)]">
                    <th className="py-2 pr-2">STT</th>
                    <th className="py-2 pr-2">Mã TS</th>
                    <th className="py-2 pr-2">Tên dịch vụ</th>
                    <th className="py-2 pr-2 text-right">Đơn giá (VND)</th>
                    <th className="py-2 pr-2 text-right">Thuế suất</th>
                    <th className="py-2 pr-2 text-right">Tiền thuế</th>
                    <th className="py-2 text-right">Thành tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.items.map((item) => (
                    <tr key={item.asset_id} className="border-b border-[var(--color-border)] text-[var(--color-text)]">
                      <td className="py-1.5 pr-2">{item.stt}</td>
                      <td className="py-1.5 pr-2 font-mono">{item.asset_tag}</td>
                      <td className="py-1.5 pr-2">{item.name}</td>
                      <td className="py-1.5 pr-2 text-right">{vnd.format(item.unit_price_vnd)}</td>
                      <td className="py-1.5 pr-2 text-right">{item.vat_rate}</td>
                      <td className="py-1.5 pr-2 text-right">{vnd.format(item.vat_amount_vnd)}</td>
                      <td className="py-1.5 text-right">{vnd.format(item.total_amount_vnd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-[var(--color-text-muted)]">Cộng tiền hàng</dt>
              <dd className="font-semibold text-[var(--color-text)]">{vnd.format(preview.total_before_tax_vnd)} ₫</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--color-text-muted)]">Tiền thuế GTGT</dt>
              <dd className="font-semibold text-[var(--color-text)]">{vnd.format(preview.total_vat_vnd)} ₫</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--color-text-muted)]">Tổng thanh toán</dt>
              <dd className="font-semibold text-[var(--color-text)]" data-testid="invoice-total">
                {vnd.format(preview.total_payment_vnd)} ₫
              </dd>
            </div>
          </dl>
          <p className="mt-2 text-xs italic text-[var(--color-text-secondary)]">{preview.amount_in_words_vi}</p>
          <p className="mt-3 break-all font-mono text-[11px] text-[var(--color-text-muted)]">
            SHA-256 dữ liệu: {preview.audit_hash}
          </p>
          <p className="mt-2 text-[11px] text-[var(--color-text-muted)]">
            Bảng kê nội bộ, chưa gắn chữ ký số của tổ chức chứng thực (CA); cần đối chiếu pháp lý trước
            khi dùng làm hóa đơn điện tử chính thức.
          </p>
        </section>
      )}

      <PokaYokeAlertModal failure={failure} onClose={() => setFailure(null)} />
    </div>
  );
}
