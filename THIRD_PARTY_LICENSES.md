<!-- SPDX-License-Identifier: Apache-2.0 -->
# Giấy phép Thư viện & Thành phần Bên thứ ba (`THIRD_PARTY_LICENSES.md`)

Tài liệu này liệt kê đầy đủ các thư viện JavaScript/TypeScript, base image Docker và dịch vụ BI được sử dụng trong kho mã nguồn **`itasset-dxos-frontend`** (Lớp 2 — ITAsset & FinOps DX-OS).

Toàn bộ mã nguồn tự phát triển trong kho lưu trữ này được cấp phép theo **Apache License 2.0** (`SPDX-License-Identifier: Apache-2.0`). Toàn bộ gói phụ thuộc được cài đặt qua `npm ci` từ `frontend/package-lock.json` (không commit `node_modules/` vào Git).

## 1. Thư viện Frontend (`frontend/package.json`)

| Thư viện | Phiên bản | Mục đích sử dụng | Giấy phép |
| :--- | :--- | :--- | :--- |
| `react` / `react-dom` | `^19.3.1` | Thư viện giao diện người dùng (UI) | **MIT** |
| `react-router-dom` | `^7.18.7` | Điều hướng 4 không gian H-P-D-I & `ProtectedRoute` | **MIT** |
| `keycloak-js` | `^26.2.5` | Xác thực SSO OIDC (Authorization Code + PKCE S256) | **Apache-2.0** |
| `axios` | `^1.21.1` | HTTP client tự động đính kèm Bearer JWT gửi qua APISIX | **MIT** |
| `lucide-react` | `^1.85.0` | Bộ biểu tượng giao diện | **ISC** |
| `tailwindcss` / `@tailwindcss/vite` | `^4.3.5` | Hệ thống CSS tiện ích | **MIT** |
| `vite` / `@vitejs/plugin-react` | `^8.4.0` / `^6.3.0` | Công cụ đóng gói & dev server | **MIT** |
| `typescript` | `~7.0.2` | Kiểm tra kiểu tĩnh TypeScript | **Apache-2.0** |
| `vitest` / `@testing-library/react` / `@testing-library/jest-dom` | `^5.1.2` / `^16.3.3` / `^8.0.0` | Kiểm thử đơn vị & component | **MIT** |
| `oxlint` / `jsdom` | `^1.94.0` / `^31.0.1` | Kiểm tra tĩnh mã nguồn & DOM test | **MIT** |

## 2. Base Image & Dịch vụ BI Độc lập (`Dockerfile`, `bi/metabase/`)

| Thành phần | Image tham chiếu | Hình thức sử dụng | Giấy phép |
| :--- | :--- | :--- | :--- |
| **Node.js Runtime** | `node:22-alpine` | Base image giai đoạn build SPA | **MIT** |
| **Nginx** | `nginx:1.27-alpine` | Base image phục vụ tệp tĩnh SPA | **BSD-2-Clause** |
| **Metabase OSS** | `metabase/metabase:v0.50.33` | Container độc lập kết nối PostgreSQL qua `readonly_user` | **AGPL-3.0** *(Open Source Edition)* |

Xem thêm bảng tổng hợp toàn hệ sinh thái tại [`itasset-dxos-core/THIRD_PARTY_LICENSES.md`](https://github.com/Olympic-OpenSource/itasset-dxos-core/blob/main/THIRD_PARTY_LICENSES.md).
