<!-- SPDX-License-Identifier: Apache-2.0 -->

# Phase 0 & Phase 1 — Audit Hiện Trạng & Data Mapping (Day 3 / Part 1)

## 1. Tài liệu & Repository đã kiểm tra

- **Tài liệu dự án:**
  - `Ke_Hoach_Chia_Viec_ITAsset_FinOps_DXOS_OLP2026.xlsx` (Sheet `01_Tong_Quan_Dashboard`, `02_Chi_Tiet_Cong_Viec` — NV-15, `03_Luong_Du_Lieu_Hop_Dong`, `04_GitHub_Chong_Xung_Dot`, `05_Lich_Trinh_5_Ngay`, `06_Kiem_Chung_E2E_PoF` — E2E-05).
  - `1.docx` (Phần 1–6, Bảng E2E-01..07, Lộ trình Ngày 3).
  - `README.md`, `frontend/README.md`, `LICENSE` (Apache-2.0), `.github/CODEOWNERS`, `.github/workflows/ci.yml`.
- **3 Repositories trong `Olympic-OpenSource`:**
  - `itasset-dxos-core` (`origin/dev` @ `ac4bf91`): `postgres/01_schema.sql`, `postgres/02_audit_trail.sql`, `postgres/03_rls_and_roles.sql`, `docker-compose.yml`, `.env.example`, `apisix/apisix.yaml`, `keycloak/realm-export.json`, `scripts/check_spdx.sh`.
  - `itasset-dxos-backend` (`origin/dev` @ `0367abb`): `app/main.py`, `docker-compose.yml`, `scripts/seed_data.py`, `plugins/finops-ai/main.py`, `data/DATA_LICENSES.md`, `data/processed/*.csv`.
  - `itasset-dxos-frontend` (local repo trên nhánh `feat/finops-groq-chatbot` @ `de166ee`): đối chiếu với `origin/dev`, `feat/finops-dashboard`, `feat/nv2-completion`.

---

## 2. Kết quả Audit hiện trạng (Phase 0)

### 2.1. Trạng thái Git & Branch
- Branch hiện tại: `feat/finops-groq-chatbot` (working tree sạch).
- Có nhánh local khác `feat/finops-dashboard` (`08d5b0a`) từng thử nghiệm NV-15 trước khi `itasset-dxos-backend` & `itasset-dxos-core` hoàn tất Ngày 3.
- Trên nhánh hiện tại `feat/finops-groq-chatbot`, `bi/metabase/` chỉ có `.gitkeep` và `frontend/src/pages/Analytics/AnalyticsPage.tsx` vẫn là `PlaceholderCard`.

### 2.2. Những thành phần đã có & phần còn thiếu / lỗi phát hiện
1. **Đã có trong Core & Backend (`origin/dev`):**
   - PostgreSQL schema (`01_schema.sql`): `departments`, `users`, `assets`, `asset_requests`, `telemetry_metrics`, `cloud_pricing`, `finops_recommendations`, `asset_audit_trail`.
   - Tài khoản read-only (`03_rls_and_roles.sql`): `readonly_user` đã được cấp `SELECT` trên toàn bộ bảng trong schema `public`, cùng RLS policy `assets_readonly_bi_select` và `asset_requests_readonly_bi_select` (`USING (TRUE)`), và bị thu hồi `INSERT/UPDATE/DELETE/TRUNCATE`.
   - Dữ liệu mở (`seed_data.py` + `data/processed/`): 5 phòng ban (`ENG`, `MKT`, `SALES`, `HR`, `FIN`), 50 nhân sự (gồm 2 tài khoản offboarded `is_active = FALSE`), 100 `CLOUD_VM` (20 VM có `CPU < 5%` kéo dài 18–30 ngày, 2 VM `ORPHANED`), 10 `SAAS_LICENSE`, và 5.892 bản ghi `telemetry_metrics` (`cpu_utilization_percent`, `memory_utilization_percent`).
   - Backend API (`app/main.py`): có `GET /api/v1/assets`, `GET /api/v1/users`, `GET /api/v1/finops/status`, `GET /api/v1/finops/recommendations`, `POST /api/v1/finops/execute/{rec_id}`.
2. **Còn thiếu / Sai lệch cần xử lý đúng phạm vi:**
   - **Sai tên cột trong bản nháp `feat/finops-dashboard`:** Bản cũ truy vấn `tm.cpu_avg_pct`, nhưng schema thực tế của `telemetry_metrics` là `metric_name = 'cpu_utilization_percent'` và `metric_value`. Ngoài ra bản cũ chưa tính **tỷ lệ nhàn rỗi (`idle / total`)** ở Chart 2 và dùng tên dashboard sai chuẩn (`IT Asset & FinOps Command Center` thay vì **`ITAsset & FinOps — Cost Analytics`**).
   - **Metabase service chưa có trong `itasset-dxos-core/docker-compose.yml`:** Thuộc phạm vi repo `core` (owner Thuận), nên repo frontend cung cấp kèm `bi/metabase/docker-compose.metabase.yml` (join `dxos-net`, giới hạn RAM 768M / `-Xmx512m`) và script `bi/metabase/provision_metabase.py` để dựng/tái tạo mà không sửa chéo repo `core`.
   - **Signed Embedding trên Backend chưa có:** `itasset-dxos-backend` chưa có endpoint ký JWT Metabase (`METABASE_SECRET_KEY` không được phép đặt ở frontend). Do đó frontend hỗ trợ nhúng iframe qua `VITE_METABASE_DASHBOARD_URL` (khi được cung cấp URL/token an toàn từ server-side) và **fallback an toàn** mở tab riêng + tóm tắt KPI đọc từ REST API thật (`GET /api/v1/assets`, `GET /api/v1/users`, `GET /api/v1/finops/recommendations`).
   - **Telemetry API trên Backend chưa có:** Backend REST API hiện không trả chuỗi `telemetry_metrics` cho từng tài sản; frontend không tự bịa số CPU mà hiển thị rõ nguồn telemetry đầy đủ nằm ở Metabase (`readonly_user`).

---

## 3. Data Mapping cho 4 Biểu đồ bắt buộc (Phase 1)

Dashboard Metabase: **`ITAsset & FinOps — Cost Analytics`** (Kết nối PostgreSQL bằng `readonly_user`, tuyệt đối chỉ `SELECT`).

| Biểu đồ | Bảng & Trường nguồn | Công thức / Điều kiện chính | Chống trùng lặp & Lưu ý |
|---|---|---|---|
| **Chart 1 — Tổng chi phí Cloud/SaaS theo phòng ban** | `assets a` (`id`, `department_id`, `asset_type`, `monthly_cost`, `currency`, `status`, `purchased_at`, `created_at`) LEFT JOIN `departments d` (`id`, `code`, `name`, `budget_limit`) | `WHERE a.status NOT IN ('REVOKED', 'EXPIRED')`<br>`SUM(a.monthly_cost)` theo `(d.name, a.asset_type, a.currency)` + KPI tổng toàn hệ thống theo từng `currency`. Lọc kỳ qua `COALESCE(a.purchased_at, (a.created_at AT TIME ZONE 'UTC')::date)`. | Không join `telemetry_metrics` vào truy vấn chi phí nên không nhân bản `monthly_cost`. Giữ nguyên `currency`, không tự quy đổi USD/VND. `MAX(d.budget_limit)` tránh cộng trùng hạn mức. |
| **Chart 2 — Tỷ lệ tài nguyên nhàn rỗi (`CPU < 5%`)** | `assets a` INNER JOIN `telemetry_metrics tm` (`asset_id`, `metric_name`, `metric_value`, `recorded_at`) LEFT JOIN `departments d`, `users u` | Lọc `tm.metric_name = 'cpu_utilization_percent'` và `a.status NOT IN ('REVOKED', 'EXPIRED')`. Tính `AVG(tm.metric_value)` theo từng `a.id` trong khoảng `{{start_date}}..{{end_date}}`. Ngưỡng: `avg_cpu_pct < 5.0` → Nhàn rỗi; ngược lại → Đang hoạt động. | Tính `AVG` theo nhiều bản ghi (`sample_count`), không lấy 1 bản ghi đơn lẻ. Tách 2 câu: (2a) Tỷ lệ Nhàn rỗi vs Hoạt động (`idle_count`, `total_monitored`, `ratio_pct`) và (2b) Danh sách chi tiết tài nguyên `< 5%`. |
| **Chart 3 — Tài sản vô chủ / Shadow IT / Offboarded** | `assets a` (`id`, `asset_tag`, `name`, `asset_type`, `status`, `assigned_to`, `monthly_cost`, `currency`) LEFT JOIN `users u` (`id`, `username`, `is_active`) LEFT JOIN `departments d` | Lọc `a.status NOT IN ('REVOKED', 'EXPIRED')` và `(a.status = 'ORPHANED' OR u.is_active = FALSE OR a.assigned_to IS NULL)`. Phân loại rạch ròi: `Orphaned (Offboarded owner)`, `Orphaned`, `Offboarded owner`, `Unassigned (In-Use / Shadow IT)`, `Unassigned (Available Pool)`. | Dựa hoàn toàn vào `assets.status`, `assets.assigned_to`, `users.is_active` (không suy luận từ tên user). Mỗi `assets.id` xuất hiện tối đa 1 dòng nhờ quan hệ `N:1` tới `users` và `departments`. |
| **Chart 4 — Chi phí tiết kiệm dự kiến và thực tế** | `finops_recommendations fr` (`id`, `asset_id`, `estimated_monthly_savings`, `status`, `created_at`, `resolved_at`) | **Projected Savings:** `status = 'OPEN'` (theo `DATE_TRUNC('month', created_at)`).<br>**Actual Savings:** `status = 'EXECUTED' AND resolved_at IS NOT NULL` (chỉ xác nhận khi Backend thực thi `POST /api/v1/finops/execute/{rec_id}`). | Không coi đề xuất `OPEN` là tiết kiệm thực tế. Khi `executed_count = 0` hoặc chưa có dữ liệu, trả `actual_savings_usd = NULL` kèm trạng thái rõ ràng thay vì bịa số. |
