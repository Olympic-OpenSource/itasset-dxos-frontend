<!-- SPDX-License-Identifier: Apache-2.0 -->

# Báo cáo Hoàn thiện & Kiểm thử NV2 (`feat/nv2-completion`)

## 1. Các vấn đề NV2 đã bổ sung & sửa

1. **Client-side TTL `<= 14` ngày (`RequestForm.tsx`)**: Bổ sung chặn `ttl_days > 14`, `<= 0`, số âm hoặc không nguyên ngay tại trường nhập trước khi gọi API; Backend vẫn thực thi lớp chặn thứ hai (HTTP 422 Poka-yoke).
2. **Script kiểm tra SPDX (`scripts/check_spdx.sh`)**: Sửa `-path './node_modules'` thành `-path '*/node_modules'` để không quét nhầm `frontend/node_modules` khi chạy trên máy phát triển.
3. **Mở rộng bộ kiểm thử tự động (38/38 tests PASS)**:
   - `SelfService.test.tsx`: Kiểm tra TTL `0`, `-3`, `2.5`, `15` bị chặn; kiểm tra HTTP 422 Poka-yoke giữ nguyên dữ liệu form; kiểm tra gửi đơn hợp lệ (`POST /api/v1/requests`).
   - `Process.test.tsx`: Kiểm tra Lead `Approve` / `Reject` có lý do, `Staff` không thấy nút duyệt, `Offboard` thất bại không đổi trạng thái nhân sự, và `AuditLedger` verify `valid: true` / `valid: false` / lỗi kết nối.

---

## 2. Kết quả kiểm tra thực tế

| Kiểm tra | Lệnh | Kết quả |
|---|---|---|
| Unit & Component Tests | `npm.cmd run test` | **PASS** — 5 test files, **38/38 tests passed** |
| TypeScript Type Check | `npx.cmd tsc --noEmit` | **PASS** — 0 lỗi |
| Lint | `npm.cmd run lint` | **PASS** — 0 errors (6 warnings `set-state-in-effect`) |
| Production Build | `npm.cmd run build` | **PASS** (`2.17s`) |
| SPDX Apache-2.0 Check | `bash scripts/check_spdx.sh` | **PASS** — 50/50 files hợp lệ |

---

## 3. Phần còn phụ thuộc Backend / Hạ tầng (Chưa kiểm thử live)

- **SaaS Catalog API**: Backend (`app/main.py`) chưa có endpoint `GET /api/v1/saas-catalog` (mới có `data/processed/saas_catalog.csv`), nên `RequestForm.tsx` tạm dùng `SAAS_PACKAGES` fallback. Đề xuất contract tối thiểu:
  ```json
  GET /api/v1/saas-catalog -> { "items": [{ "id": "gitlab-ultimate", "saas_name": "GitLab Ultimate", "plan_tier": "1 Seat", "monthly_price_per_seat_usd": 99 }] }
  ```
- **Kiểm thử E2E live (Keycloak + APISIX `localhost:9080` + FastAPI + PostgreSQL + n8n + Telegram)**: Chưa chạy được trên máy hiện tại do thiếu dịch vụ Backend/APISIX/n8n đang chạy.
