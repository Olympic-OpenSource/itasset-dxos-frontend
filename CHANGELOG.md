<!-- SPDX-License-Identifier: Apache-2.0 -->

# Changelog

Tất cả các thay đổi đáng chú ý của kho lưu trữ **`itasset-dxos-frontend`** (Lớp 2 — Cổng Web H-P-D-I, Metabase BI & Bot phê duyệt chat trong hệ sinh thái **ITAsset & FinOps DX-OS — OLP PMNM 2026**) được ghi nhận theo chuẩn [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) và [Semantic Versioning](https://semver.org/).

## [1.2.0] - 2026-12-09

### Fixed & Polished (PR #37)
- **Giao diện & RBAC:** Tinh chỉnh phân quyền trang Home/Analytics theo vai trò, cố định thanh tiêu đề (sticky header), bảo vệ chống tự offboard chính mình (`StaffOffboard`), bổ sung tên người gửi thay cho UUID thô ở Trung tâm Phê duyệt.
- **Trải nghiệm FinOps AI & Gia hạn:** Sửa cuộn chuột mượt cho hộp thoại FinOps Chatbot, Việt hóa toàn bộ lý do khuyến nghị & regex trích dẫn RAG, bổ sung rào chắn kiểm tra điều kiện gia hạn (`MyAssets`), và đồng bộ chuẩn kiểm thử (**105/105** Vitest PASS, `tsc --noEmit` 0 lỗi, `oxlint` 0 errors, **84/84** tệp SPDX Apache-2.0).

## [1.1.0] - 2026-12-08

### Added & Changed
- **Nhúng Metabase BI Signed Embedding (`/analytics`):**
  - Tạo `frontend/src/services/analyticsService.ts` gọi `GET /api/v1/analytics/embedded-url` (tương thích lùi `/api/v1/analytics/metabase/embed`, hỗ trợ chế độ mock song song `VITE_ANALYTICS_EMBED_MOCK`) và hỗ trợ `dashboard_id` dạng số hoặc chuỗi entity ID.
  - Tạo `frontend/src/components/analytics/EmbedToolbar.tsx` và nâng cấp `AnalyticsPage.tsx` với khung `<iframe>` responsive, Skeleton Loading, màn hình xử lý lỗi thân thiện kèm nút **Thử kết nối lại**, thanh công cụ **Làm mới dữ liệu**, **Mở toàn màn hình** (Fullscreen API) và tự gia hạn token trước 10 phút.
  - Cập nhật `bi/metabase/provision_metabase.py` tự động bật Static Signed Embedding và xuất bản dashboard.
- **Bộ lọc `[Tất cả | Tài sản của tôi]` (`?mine=true`):** Bổ sung tham số `options?: { mine?: boolean }` vào `fetchMyAssets` (`frontend/src/api/selfService.ts`) và cụm nút Toggle kèm badge đếm số lượng trên `MyAssets.tsx` cho vai trò `Lead`, `IT_Admin`, `FinOps` (ẩn hoàn toàn với `Staff`).
- **Tab Hóa đơn & Bảng kê FinOps (QĐ 1450/QĐ-TCT):**
  - Tạo `InvoiceBillingTab.tsx` gắn vào `FinOpsAIPage.tsx` với bộ lọc Kỳ tính cước / Phòng ban / MST, tự động khóa xuất chứng từ khi thay đổi đầu vào, và bản xem trước hóa đơn chuẩn 7 phần (Mẫu số `1/001`, Ký hiệu `C26TDA`, bảng 7 cột có `KCT*`, 4 dòng tổng tiền + chữ tiếng Việt, hiển thị trung thực trạng thái chữ ký **`CHƯA KÝ SỐ`** theo `signature_status: "UNSIGNED"` từ Backend, Audit Trail SHA-256).
  - Hợp nhất toàn bộ client gọi API hóa đơn vào `frontend/src/api/invoices.ts`.
  - Tạo `PokaYokeAlertModal.tsx` hiển thị trực quan danh sách lỗi HTTP 422 (`INVALID_TAX_CODE`, `ORPHANED_ASSET_DETECTED`, `UNAPPROVED_REQUEST_PENDING`) kèm hướng dẫn khắc phục.
  - Tạo `printInvoice.ts` hỗ trợ nút **In hóa đơn** xuất bản in A4 sạch đồng bộ trạng thái `CHƯA KÝ SỐ` cùng nút **Xuất PDF (MinIO)** trả Presigned URL 2 giờ.
- **Tài liệu & Kiểm thử:** Bổ sung `THIRD_PARTY_LICENSES.md`, `EmbedToolbar.test.tsx`, `analyticsService.test.ts`, `invoices.test.ts`, `InvoiceBillingTab.test.tsx`, mở rộng `AnalyticsPage.test.tsx` và `SelfService.test.tsx` (**16/16** test files, **105/105** tests PASS, **84/84** tệp đạt chuẩn SPDX Apache-2.0).

## [1.0.0] - 2026-12-06

### Added & Changed
- **Cổng giao diện Web H-P-D-I (React 19 + TypeScript + Vite + Tailwind CSS v4):** 4 không gian chuẩn hóa `[H]` Self-Service (`MyAssets`, `RequestForm` kiểm soát Poka-yoke + báo giá thời gian thực), `[P]` Process (`Approvals`, `StaffOffboard` Kill-switch, `AuditLedger` xác minh SHA-256), `[D]` Analytics (chi phí đa tiền tệ, Metabase BI), `[I]` FinOps AI Center (`FinOpsDashboard`, thu hồi 1 chạm, xuất CSV, `FinOpsChatbot` RBAC).
- **Xác thực SSO & Phân quyền RBAC:** Tích hợp `keycloak-js` singleton với OIDC Authorization Code + PKCE S256, `ProtectedRoute` và `Axios` client tự động gắn Bearer JWT / refresh token.
- **Hạ tầng BI & ChatOps:** Cấu hình `bi/metabase/` (`docker-compose.metabase.yml`, `queries.sql`, `provision_metabase.py`) và tích hợp Telegram Bot Inline Keyboard (`integrations/chat-bot/`).
- **Đóng gói & CI/CD:** `Dockerfile` multi-stage (`node:22-alpine` + `nginx:1.27-alpine`), `docker-compose.yml`, GitHub Actions CI (`Gitleaks`, `check_spdx.sh`, `vitest`, `tsc`, `oxlint`, `vite build`).
