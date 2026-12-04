<!-- SPDX-License-Identifier: Apache-2.0 -->

# Thiết lập Metabase BI — `ITAsset & FinOps — Cost Analytics`

## 1. Nguyên tắc bảo mật & kết nối Read-only

1. **Kết nối PostgreSQL chỉ đọc (`readonly_user`):**
   - Sử dụng role `readonly_user` đã được tạo sẵn trong `itasset-dxos-core/postgres/03_rls_and_roles.sql`.
   - Role này chỉ có quyền `SELECT` (bao gồm RLS policy `assets_readonly_bi_select` & `asset_requests_readonly_bi_select`) và đã bị thu hồi `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`.
   - Tuyệt đối **không** dùng tài khoản superuser (`postgres`, `itasset_admin`) hoặc `app_user` cho Metabase.
2. **Không lộ bí mật ở Frontend:**
   - Không lưu `POSTGRES_READONLY_PASSWORD`, `METABASE_ADMIN_PASSWORD` hoặc `METABASE_EMBEDDING_SECRET_KEY` trong `frontend/.env`, biến `VITE_*` hay trình duyệt.
   - Không bật Public Dashboard trái phép để vượt qua xác thực; nếu dùng Signed Embedding, JWT phải được ký ở Backend/server-side.

---

## 2. Khởi chạy Metabase (nếu Core chưa dựng sẵn container)

`itasset-dxos-core/docker-compose.yml` hiện chưa khai báo service `metabase`. Khi Core (`dxos-net` + `itasset-postgres`) và Backend đã chạy, có thể khởi động Metabase gắn vào mạng `dxos-net` bằng tệp đi kèm:

```bash
docker compose -f bi/metabase/docker-compose.metabase.yml up -d
```

- Cổng mặc định: `http://localhost:3002`
- Giới hạn tài nguyên: `768M` container limit, JVM `JAVA_TOOL_OPTIONS="-Xmx512m"`.

---

## 3. Tự động tạo 4 biểu đồ & Dashboard (Không hardcode ID)

Script [`provision_metabase.py`](./provision_metabase.py) đọc các câu SQL trong [`queries.sql`](./queries.sql), kiểm tra chặt chẽ chỉ cho phép `SELECT`/`WITH` và role `readonly_user`, rồi tạo hoặc cập nhật theo tên (không phụ thuộc ID cố định):

```bash
# Kiểm tra cú pháp và kế hoạch câu hỏi (không cần Metabase đang chạy)
python bi/metabase/provision_metabase.py --dry-run

# Nạp tự động lên Metabase đang chạy
METABASE_URL=http://localhost:3002 \
METABASE_ADMIN_EMAIL=admin@example.com \
METABASE_ADMIN_PASSWORD=your_metabase_admin_password \
POSTGRES_READONLY_USER=readonly_user \
POSTGRES_READONLY_PASSWORD=your_readonly_password \
python bi/metabase/provision_metabase.py
```

Hoặc tạo thủ công trong Metabase UI:
- **Database:** Host `postgres`, Port `5432`, DB `itasset_dxos`, Username `readonly_user`.
- **Dashboard:** **`ITAsset & FinOps — Cost Analytics`**, gồm 4 biểu đồ chính:
  1. **Chart 1 — Tổng chi phí Cloud/SaaS theo phòng ban** (`chart1_cloud_saas_cost_by_department` Stacked Bar + `chart1b_system_total_cost` KPI tổng hệ thống).
  2. **Chart 2 — Tỷ lệ tài nguyên nhàn rỗi (`CPU < 5%`)** (`chart2_idle_resource_ratio` Donut/Pie + `chart2b_low_utilization_assets` bảng chi tiết các máy CPU trung bình `< 5%`).
  3. **Chart 3 — Tài sản vô chủ / Shadow IT / Offboarded** (`chart3_shadow_it_breakdown` Bar + `chart3b_shadow_it_detail_list` bảng chi tiết phân tách `Orphaned`, `Offboarded owner`, `Unassigned`).
  4. **Chart 4 — Chi phí tiết kiệm dự kiến và thực tế** (`chart4_projected_vs_actual_savings` Grouped Bar so sánh `OPEN` vs `EXECUTED` + `chart4b_savings_kpi_status` trạng thái xác nhận).

---

## 4. Tích hợp với Frontend React (`/analytics`)

- Nếu Backend đã cấu hình Signed Embedding và cung cấp URL/token an toàn: cấu hình `VITE_METABASE_DASHBOARD_URL` trong `frontend/.env`.
- Nếu Backend **chưa** hỗ trợ Signed Embedding (hiện trạng `itasset-dxos-backend` chưa có endpoint ký JWT Metabase): để trống `VITE_METABASE_DASHBOARD_URL` và tùy chọn đặt `VITE_METABASE_BASE_URL=http://localhost:3002` để người dùng mở Metabase trong tab mới (giữ nguyên xác thực của Metabase).
- Trang `/analytics` luôn hiển thị thêm phần tổng quan thực chứng đọc trực tiếp từ Backend API (`GET /api/v1/assets`, `GET /api/v1/users`, `GET /api/v1/finops/recommendations`) với các trạng thái loading/error/empty trung thực.

---

## 5. Kiểm chứng E2E-05

1. Xác nhận `readonly_user` không thể chạy `UPDATE`/`DELETE`/`INSERT` trên PostgreSQL.
2. Mở Dashboard **`ITAsset & FinOps — Cost Analytics`** trên Metabase (hoặc qua `/analytics` trên Web):
   - Chart 1 khớp tổng `monthly_cost` theo 5 phòng ban (`ENG`, `MKT`, `SALES`, `HR`, `FIN`), không nhân bản bởi telemetry.
   - Chart 2 hiển thị 20/100 VM nhàn rỗi (`20.00%`) và danh sách 20 VM `CPU < 5%` khớp `server_traces_sample.csv`.
   - Chart 3 hiển thị đúng các tài sản `ORPHANED` / thuộc nhân sự `is_active = FALSE` (`az-vm-021`, `az-vm-022` sau seed hoặc sau Offboard).
   - Chart 4 hiển thị `Projected Savings` từ các đề xuất `OPEN`, và chỉ ghi nhận `Actual Savings` sau khi có bản ghi `EXECUTED` đã xác nhận thu hồi 1 chạm qua Backend.
