// SPDX-License-Identifier: Apache-2.0

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Self-contained HTML preview rendered via iframe srcDoc when VITE_ANALYTICS_EMBED_MOCK=true,
 * allowing full UI testing of /analytics (Skeleton, EmbedToolbar, Fullscreen, 4 charts layout)
 * without requiring a live Metabase container on :3002 or Backend JWT signing.
 */
export function buildMockMetabasePreviewDoc(mockEmbedUrl: string, expiresInSeconds: number | null): string {
  const escapedUrl = escapeHtml(mockEmbedUrl);
  const ttlLabel = expiresInSeconds ? `${expiresInSeconds}s` : 'N/A';

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ITAsset & FinOps — Metabase BI Mock Preview</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f8fafc;
      color: #0f172a;
      padding: 20px;
      line-height: 1.5;
    }
    .banner {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      border-radius: 10px;
      padding: 12px 16px;
      margin-bottom: 18px;
      font-size: 13px;
    }
    .banner strong { color: #1d4ed8; }
    .url-pill {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      background: #ffffff;
      border: 1px solid #dbeafe;
      color: #1e40af;
      padding: 4px 8px;
      border-radius: 6px;
      word-break: break-all;
    }
    .kpi-row {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }
    .kpi {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px 16px;
    }
    .kpi-label { font-size: 12px; color: #64748b; }
    .kpi-val { font-size: 22px; font-weight: 700; margin-top: 4px; color: #0f172a; }
    .kpi-sub { font-size: 11px; color: #059669; margin-top: 2px; }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }
    .card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 16px;
      min-height: 245px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .card h3 { font-size: 14px; font-weight: 600; margin-bottom: 4px; }
    .card p.desc { font-size: 12px; color: #64748b; margin-bottom: 12px; }
    .bar-row { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; font-size: 12px; }
    .bar-label { width: 88px; color: #334155; font-weight: 500; }
    .bar-track { flex: 1; height: 10px; background: #f1f5f9; border-radius: 999px; overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 999px; background: #2563eb; }
    .bar-val { width: 68px; text-align: right; font-family: ui-monospace, monospace; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #f1f5f9; }
    th { color: #64748b; font-weight: 600; font-size: 11px; text-transform: uppercase; }
    .badge-warn { background: #fef3c7; color: #92400e; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: 600; }
    .badge-danger { background: #fee2e2; color: #b91c1c; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: 600; }
    @media (max-width: 900px) {
      .kpi-row, .grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <div class="banner">
    <div>
      <strong>Metabase BI Mock Preview (v1.1 Parallel UI Mode)</strong> — Dữ liệu minh họa 4 biểu đồ khi chưa chạy Metabase Docker (<code style="font-family:monospace">:3002</code>) &amp; Backend JWT. TTL Contract: <strong>${ttlLabel}</strong>.
    </div>
    <span class="url-pill">${escapedUrl}</span>
  </div>

  <div class="kpi-row">
    <div class="kpi">
      <div class="kpi-label">Tổng chi phí Cloud/SaaS tháng</div>
      <div class="kpi-val">$14,820</div>
      <div class="kpi-sub">5 phòng ban • readonly_user</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Máy chủ nhàn rỗi (CPU &lt; 5%)</div>
      <div class="kpi-val">20 / 100 VM</div>
      <div class="kpi-sub" style="color:#d97706;">20.0% cần rà soát</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Tài sản vô chủ / Shadow IT</div>
      <div class="kpi-val">6 tài sản</div>
      <div class="kpi-sub" style="color:#dc2626;">ORPHANED &amp; Unassigned</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Tiết kiệm dự kiến / tháng</div>
      <div class="kpi-val">$4,120</div>
      <div class="kpi-sub">~27.8% tối ưu FinOps</div>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <div>
        <h3>Chart 1 — Chi phí Cloud/SaaS theo phòng ban</h3>
        <p class="desc">Tổng hợp theo tháng (Mock Contract dữ liệu chuẩn từ bi/metabase/queries.sql)</p>
        <div class="bar-row"><span class="bar-label">Engineering</span><div class="bar-track"><div class="bar-fill" style="width:92%"></div></div><span class="bar-val">$6,450</span></div>
        <div class="bar-row"><span class="bar-label">Sales</span><div class="bar-track"><div class="bar-fill" style="width:54%;background:#0ea5e9"></div></div><span class="bar-val">$3,210</span></div>
        <div class="bar-row"><span class="bar-label">Marketing</span><div class="bar-track"><div class="bar-fill" style="width:42%;background:#6366f1"></div></div><span class="bar-val">$2,480</span></div>
        <div class="bar-row"><span class="bar-label">Finance</span><div class="bar-track"><div class="bar-fill" style="width:28%;background:#14b8a6"></div></div><span class="bar-val">$1,640</span></div>
        <div class="bar-row"><span class="bar-label">HR</span><div class="bar-track"><div class="bar-fill" style="width:18%;background:#64748b"></div></div><span class="bar-val">$1,040</span></div>
      </div>
    </div>

    <div class="card">
      <div>
        <h3>Chart 2 — Tài nguyên nhàn rỗi (CPU &lt; 5% trong 14 ngày)</h3>
        <p class="desc">Phát hiện Zombie VM từ telemetry server_traces_sample</p>
        <table>
          <thead><tr><th>Tài sản</th><th>Phòng ban</th><th>CPU TB</th><th>Chi phí/tháng</th></tr></thead>
          <tbody>
            <tr><td>az-vm-014</td><td>Engineering</td><td><span class="badge-warn">1.8%</span></td><td>$290</td></tr>
            <tr><td>az-vm-027</td><td>Marketing</td><td><span class="badge-warn">2.4%</span></td><td>$240</td></tr>
            <tr><td>az-vm-052</td><td>Sales</td><td><span class="badge-warn">3.1%</span></td><td>$195</td></tr>
            <tr><td>az-vm-088</td><td>Engineering</td><td><span class="badge-warn">4.0%</span></td><td>$310</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <div>
        <h3>Chart 3 — Shadow IT &amp; Tài sản ORPHANED</h3>
        <p class="desc">Tài sản thuộc nhân sự đã Offboarded hoặc chưa gán chủ sở hữu</p>
        <table>
          <thead><tr><th>Tài sản</th><th>Loại</th><th>Trạng thái</th><th>Chi phí</th></tr></thead>
          <tbody>
            <tr><td>az-vm-021</td><td>CLOUD_VM</td><td><span class="badge-danger">ORPHANED</span></td><td>$320/tháng</td></tr>
            <tr><td>az-vm-022</td><td>CLOUD_VM</td><td><span class="badge-danger">ORPHANED</span></td><td>$280/tháng</td></tr>
            <tr><td>SAAS-FIGMA-09</td><td>SAAS_LICENSE</td><td><span class="badge-warn">UNASSIGNED</span></td><td>$45/tháng</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <div>
        <h3>Chart 4 — Chi phí tiết kiệm Dự kiến vs Thực tế</h3>
        <p class="desc">Đối soát khuyến nghị OPEN và trạng thái đã thu hồi EXECUTED</p>
        <div class="bar-row"><span class="bar-label">OPEN (Dự kiến)</span><div class="bar-track"><div class="bar-fill" style="width:82%;background:#f59e0b"></div></div><span class="bar-val">$4,120</span></div>
        <div class="bar-row"><span class="bar-label">EXECUTED (Thực tế)</span><div class="bar-track"><div class="bar-fill" style="width:36%;background:#10b981"></div></div><span class="bar-val">$1,840</span></div>
      </div>
      <p style="font-size:11px;color:#64748b;">Chuyển sang Metabase thật bằng cách tắt <code>VITE_ANALYTICS_EMBED_MOCK=false</code> sau khi ghép Backend JWT (<code>P1-02</code>).</p>
    </div>
  </div>
</body>
</html>`;
}
