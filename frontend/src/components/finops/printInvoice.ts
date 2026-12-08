// SPDX-License-Identifier: Apache-2.0
import type { InvoiceSummary } from '../../api/invoices';

function escapeHtml(value: string): string {
  return (value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatVnd(amount: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(amount));
}

export function buildPrintableInvoiceHtml(invoice: InvoiceSummary): string {
  const taxableSubtotal =
    invoice.taxable_subtotal_vnd ??
    invoice.items
      .filter((i) => i.vat_rate !== 'KCT')
      .reduce((acc, i) => acc + i.amount_before_tax_vnd, 0);
  const nonTaxableSubtotal =
    invoice.non_taxable_subtotal_vnd ??
    invoice.items
      .filter((i) => i.vat_rate === 'KCT')
      .reduce((acc, i) => acc + i.amount_before_tax_vnd, 0);
  const paymentMethod =
    invoice.payment_method || 'Chuyển khoản / Phân bổ ngân sách nội bộ (Chargeback)';
  const currency = invoice.currency || 'VND';
  const issueStamp = invoice.signed_at || invoice.issue_date;
  const rowsHtml =
    invoice.items.length === 0
      ? `<tr><td colspan="7" class="empty">Không có phát sinh chi phí tài nguyên trong kỳ đối soát này.</td></tr>`
      : invoice.items
          .map(
            (item) => `
          <tr>
            <td class="center">${item.stt}</td>
            <td>
              <div class="item-name">${escapeHtml(item.name)}</div>
              <div class="item-sub">${escapeHtml(item.asset_tag)} • ${escapeHtml(item.asset_type)}</div>
            </td>
            <td class="center">${escapeHtml(item.unit)}</td>
            <td class="center">${item.quantity}</td>
            <td class="right mono">${formatVnd(item.unit_price_vnd)}</td>
            <td class="center">${item.vat_rate === 'KCT' ? 'KCT*' : escapeHtml(item.vat_rate)}</td>
            <td class="right mono">${formatVnd(item.amount_before_tax_vnd)}</td>
          </tr>`,
          )
          .join('');

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Hóa đơn FinOps ${escapeHtml(invoice.invoice_number)}</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: "Segoe UI", Arial, Helvetica, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet { width: 100%; }
    .header {
      text-align: center;
      border-bottom: 2px solid #1d4ed8;
      padding-bottom: 10px;
    }
    .header h1 {
      margin: 0;
      font-size: 18px;
      font-weight: 700;
      color: #1d4ed8;
      letter-spacing: 0.4px;
    }
    .header p { margin: 4px 0 0; font-size: 12px; color: #334155; }
    .badge {
      display: inline-block;
      margin-left: 6px;
      padding: 2px 10px;
      border-radius: 999px;
      border: 1px solid #34d399;
      background: #ecfdf5;
      color: #047857;
      font-weight: 600;
      font-size: 11px;
    }
    .parties {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 18px;
      margin-top: 14px;
      font-size: 11.5px;
    }
    .party-title { font-weight: 700; text-transform: uppercase; margin-bottom: 2px; }
    .parties p { margin: 2px 0; }
    .pay-bar {
      margin-top: 12px;
      padding: 8px 12px;
      background: #f8fafc;
      border-left: 4px solid #1d4ed8;
      font-size: 11.5px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 12px;
      font-size: 11px;
    }
    thead { display: table-header-group; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 6px 7px;
      vertical-align: middle;
    }
    th { background: #f1f5f9; font-weight: 700; color: #1e293b; }
    .center { text-align: center; }
    .right { text-align: right; }
    .mono { font-family: Consolas, "Courier New", monospace; }
    .item-name { font-weight: 600; color: #0f172a; }
    .item-sub { font-size: 10px; color: #64748b; font-family: Consolas, monospace; }
    .empty { text-align: center; font-style: italic; color: #64748b; padding: 14px; }
    .note { margin: 6px 0 0; font-size: 10.5px; font-style: italic; color: #64748b; }
    .summary-section {
      break-inside: avoid;
      page-break-inside: avoid;
      margin-top: 14px;
    }
    .totals-wrap { display: flex; justify-content: flex-end; }
    .totals { width: 340px; font-size: 11.5px; }
    .totals-row { display: flex; justify-content: space-between; padding: 3px 0; }
    .totals-grand {
      display: flex;
      justify-content: space-between;
      border-top: 1.5px solid #0f172a;
      margin-top: 4px;
      padding-top: 6px;
      font-size: 13px;
      font-weight: 700;
      color: #1e40af;
    }
    .words { margin: 12px 0 0; font-size: 11.5px; }
    .signatures {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      margin-top: 18px;
      padding-top: 14px;
      border-top: 1px solid #e2e8f0;
      text-align: center;
      font-size: 11.5px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .sig-title { font-weight: 700; text-transform: uppercase; margin: 0; }
    .sig-sub { margin: 2px 0 0; font-style: italic; color: #64748b; font-size: 10.5px; }
    .sig-lead { margin-top: 44px; font-weight: 700; }
    .sig-box {
      margin: 10px auto 0;
      max-width: 260px;
      border: 1px solid #f59e0b;
      border-radius: 6px;
      background: #fffbeb;
      padding: 8px 12px;
      text-align: left;
      font-size: 10.5px;
      color: #78350f;
      line-height: 1.5;
    }
    .sig-unsigned { font-weight: 700; color: #b45309; }
    .audit-box {
      margin-top: 16px;
      padding: 10px 12px;
      border: 1px dashed #94a3b8;
      border-radius: 6px;
      background: #f8fafc;
      font-family: Consolas, "Courier New", monospace;
      font-size: 10px;
      color: #334155;
      line-height: 1.55;
      word-break: break-all;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .audit-box strong { color: #0f172a; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <h1>HÓA ĐƠN GIÁ TRỊ GIA TĂNG / BẢNG KÊ FINOPS</h1>
      <p>Mẫu số: <strong>${escapeHtml(invoice.invoice_template_code)}</strong> | Ký hiệu: <strong>${escapeHtml(invoice.invoice_series)}</strong> | Số: <strong>${escapeHtml(invoice.invoice_number)}</strong></p>
      <p>Ngày lập: <strong>${escapeHtml(invoice.issue_date)}</strong> | Kỳ tính cước: <strong>${escapeHtml(invoice.billing_period_label)}</strong></p>
      <p>Mã tra cứu: <strong class="mono">${escapeHtml(invoice.lookup_code)}</strong> | <span class="badge">✓ Đã kiểm duyệt Poka-yoke (Nội bộ)</span></p>
    </div>

    <div class="parties">
      <div>
        <div class="party-title">ĐƠN VỊ CẤP PHÁT (BÊN BÁN):</div>
        <p><strong>${escapeHtml(invoice.seller_info.name)}</strong></p>
        <p>MST: <strong class="mono">${escapeHtml(invoice.seller_info.tax_code)}</strong></p>
        <p>Địa chỉ: ${escapeHtml(invoice.seller_info.address)}</p>
      </div>
      <div>
        <div class="party-title">ĐƠN VỊ SỬ DỤNG (BÊN MUA):</div>
        <p><strong>${escapeHtml(invoice.buyer_info.name)}</strong></p>
        <p>MST đơn vị: <strong class="mono">${escapeHtml(invoice.buyer_info.tax_code)}</strong> | Mã phòng ban: <strong class="mono">${escapeHtml(invoice.department_code)}</strong></p>
        <p>Địa chỉ: ${escapeHtml(invoice.buyer_info.address || 'Chưa cập nhật')}</p>
        <p>Người phụ trách (Lead): <strong>${escapeHtml(invoice.lead_name)}</strong></p>
      </div>
    </div>

    <div class="pay-bar">
      <strong>Hình thức thanh toán:</strong> ${escapeHtml(paymentMethod)} &nbsp;|&nbsp;
      <strong>Đơn vị tiền tệ:</strong> ${escapeHtml(currency)}
    </div>

    <table>
      <thead>
        <tr>
          <th class="center" style="width:6%">STT</th>
          <th style="width:36%">Tên dịch vụ / Tài nguyên Cloud</th>
          <th class="center" style="width:8%">ĐVT</th>
          <th class="center" style="width:6%">SL</th>
          <th class="right" style="width:16%">Đơn giá (VND)</th>
          <th class="center" style="width:9%">Thuế</th>
          <th class="right" style="width:19%">Thành tiền (VND)</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
    <p class="note">*KCT: Dịch vụ phần mềm không chịu thuế GTGT theo quy định pháp luật hiện hành.</p>

    <div class="summary-section">
      <div class="totals-wrap">
        <div class="totals">
          <div class="totals-row">
            <span>Tổng tiền dịch vụ chịu thuế (10%):</span>
            <span class="mono">${formatVnd(taxableSubtotal)} đ</span>
          </div>
          <div class="totals-row">
            <span>Tiền thuế GTGT (10%):</span>
            <span class="mono">${formatVnd(invoice.total_vat_vnd)} đ</span>
          </div>
          <div class="totals-row">
            <span>Dịch vụ không chịu thuế (KCT):</span>
            <span class="mono">${formatVnd(nonTaxableSubtotal)} đ</span>
          </div>
          <div class="totals-grand">
            <span>TỔNG CỘNG TIỀN THANH TOÁN:</span>
            <span class="mono">${formatVnd(invoice.total_payment_vnd)} đ</span>
          </div>
        </div>
      </div>

      <p class="words"><strong>Số tiền viết bằng chữ:</strong> <em>${escapeHtml(invoice.amount_in_words_vi)}</em></p>

      <div class="signatures">
        <div>
          <p class="sig-title">ĐƠN VỊ THỤ HƯỞNG XÁC NHẬN</p>
          <p class="sig-sub">(Trưởng bộ phận / Lead ký, ghi rõ họ tên)</p>
          <p class="sig-lead">${escapeHtml(invoice.lead_name)}</p>
        </div>
        <div>
          <p class="sig-title">ĐƠN VỊ CẤP PHÁT (BẢNG KÊ NỘI BỘ)</p>
          <p class="sig-sub">(Chưa thực hiện ký số điện tử CA/Token)</p>
          <div class="sig-box">
            <div class="sig-unsigned">CHƯA KÝ SỐ</div>
            <div>Đơn vị phát hành: HỆ THỐNG ITASSET &amp; FINOPS DX-OS</div>
            <div>Ngày lập: ${escapeHtml(issueStamp)}</div>
          </div>
        </div>
      </div>

      <div class="audit-box">
        <div><strong>THÔNG TIN KIỂM TOÁN BẤT BIẾN (AUDIT TRAIL):</strong></div>
        <div>• Chuẩn dữ liệu: QĐ 1450/QĐ-TCT (XML Schema v2.0.0)</div>
        <div>• SHA-256 Chain Hash: ${escapeHtml(invoice.audit_hash)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function printInvoiceDocument(invoice: InvoiceSummary): void {
  const html = buildPrintableInvoiceHtml(invoice);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument ?? iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    iframe.remove();
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  let cleaned = false;
  const fallbackTimer = window.setTimeout(() => {
    if (!cleaned) {
      cleaned = true;
      iframe.remove();
    }
  }, 60_000);

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    window.clearTimeout(fallbackTimer);
    window.setTimeout(() => {
      iframe.remove();
    }, 500);
  };

  iframe.contentWindow.onafterprint = cleanup;
  iframe.contentWindow.focus();
  iframe.contentWindow.print();
}
