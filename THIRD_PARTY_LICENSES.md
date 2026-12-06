<!-- SPDX-License-Identifier: Apache-2.0 -->
# Giấy phép Phần mềm & Thành phần Bên thứ ba — kho `itasset-dxos-frontend` (`THIRD_PARTY_LICENSES.md`)

Tài liệu liệt kê thư viện npm, container image và tài nguyên giao diện của kho **itasset-dxos-frontend**. Bản tổng hợp cho cả hệ sinh thái (3 kho) nằm tại `THIRD_PARTY_LICENSES.md` của kho `itasset-dxos-core`.

- Phiên bản và giấy phép lấy từ `frontend/package.json` và **`frontend/package-lock.json`** (lockfileVersion 3, trường `license` của từng gói). Ngày kiểm tra: **2026-12-06**.
- Kho không chứa mã nguồn bên thứ ba (không commit `node_modules/`); thư viện được cài bằng `npm ci`.

## 1. Thư viện npm — phụ thuộc trực tiếp

| Gói | Khai báo (`package.json`) | Phiên bản cài (`package-lock.json`) | Giấy phép | Phạm vi | Mục đích | Nguồn chính thức |
|---|---|---|---|---|---|---|
| `@tailwindcss/vite` | `^4.3.5` | `4.3.5` | MIT | Chỉ build/kiểm thử (không nằm trong bản chạy) | Plugin Vite cho Tailwind (build) | https://www.npmjs.com/package/@tailwindcss/vite |
| `@testing-library/jest-dom` | `^8.0.0` | `8.0.0` | MIT | Chỉ build/kiểm thử (không nằm trong bản chạy) | Matcher kiểm thử DOM | https://www.npmjs.com/package/@testing-library/jest-dom |
| `@testing-library/react` | `^16.3.3` | `16.3.3` | MIT | Chỉ build/kiểm thử (không nằm trong bản chạy) | Kiểm thử component | https://www.npmjs.com/package/@testing-library/react |
| `@types/node` | `^26.6.6` | `26.6.11` | MIT | Chỉ build/kiểm thử (không nằm trong bản chạy) | Kiểu TypeScript (build) | https://www.npmjs.com/package/@types/node |
| `@types/react` | `^19.3.0` | `19.3.3` | MIT | Chỉ build/kiểm thử (không nằm trong bản chạy) | Kiểu TypeScript (build) | https://www.npmjs.com/package/@types/react |
| `@types/react-dom` | `^19.3.0` | `19.3.0` | MIT | Chỉ build/kiểm thử (không nằm trong bản chạy) | Kiểu TypeScript (build) | https://www.npmjs.com/package/@types/react-dom |
| `@vitejs/plugin-react` | `^6.3.0` | `6.3.0` | MIT | Chỉ build/kiểm thử (không nằm trong bản chạy) | Plugin React cho Vite (build) | https://www.npmjs.com/package/@vitejs/plugin-react |
| `axios` | `^1.21.1` | `1.21.1` | MIT | Chạy trên trình duyệt (đóng gói vào bản build) | HTTP client gắn Bearer JWT | https://www.npmjs.com/package/axios |
| `jsdom` | `^31.0.1` | `31.0.1` | MIT | Chỉ build/kiểm thử (không nằm trong bản chạy) | Môi trường DOM cho test | https://www.npmjs.com/package/jsdom |
| `keycloak-js` | `^26.2.5` | `26.2.5` | Apache-2.0 | Chạy trên trình duyệt (đóng gói vào bản build) | Đăng nhập SSO OIDC (PKCE) | https://www.npmjs.com/package/keycloak-js |
| `lucide-react` | `^1.85.0` | `1.85.0` | ISC | Chạy trên trình duyệt (đóng gói vào bản build) | Bộ biểu tượng | https://www.npmjs.com/package/lucide-react |
| `oxlint` | `^1.94.0` | `1.96.0` | MIT | Chỉ build/kiểm thử (không nằm trong bản chạy) | Lint mã nguồn | https://www.npmjs.com/package/oxlint |
| `react` | `^19.3.1` | `19.3.1` | MIT | Chạy trên trình duyệt (đóng gói vào bản build) | Thư viện giao diện | https://www.npmjs.com/package/react |
| `react-dom` | `^19.3.1` | `19.3.1` | MIT | Chạy trên trình duyệt (đóng gói vào bản build) | Render DOM | https://www.npmjs.com/package/react-dom |
| `react-router-dom` | `^7.18.7` | `7.18.7` | MIT | Chạy trên trình duyệt (đóng gói vào bản build) | Điều hướng 4 không gian H-P-D-I | https://www.npmjs.com/package/react-router-dom |
| `tailwindcss` | `^4.3.5` | `4.3.5` | MIT | Chỉ build/kiểm thử (không nằm trong bản chạy) | CSS tiện ích (build) | https://www.npmjs.com/package/tailwindcss |
| `typescript` | `~7.0.2` | `7.0.2` | Apache-2.0 | Chỉ build/kiểm thử (không nằm trong bản chạy) | Kiểm tra kiểu (build) | https://www.npmjs.com/package/typescript |
| `vite` | `^8.4.0` | `8.4.0` | MIT | Chỉ build/kiểm thử (không nằm trong bản chạy) | Build tool / dev server | https://www.npmjs.com/package/vite |
| `vitest` | `^5.1.2` | `5.1.2` | MIT | Chỉ build/kiểm thử (không nằm trong bản chạy) | Kiểm thử đơn vị | https://www.npmjs.com/package/vitest |

## 2. Tổng hợp giấy phép của toàn bộ 224 gói trong `package-lock.json` (gồm phụ thuộc gián tiếp)

| Giấy phép | Số gói |
|---|---|
| MIT | 176 |
| Apache-2.0 | 26 |
| MPL-2.0 | 12 |
| ISC | 3 |
| BSD-2-Clause | 2 |
| BlueOak-1.0.0 | 2 |
| BSD-3-Clause | 2 |
| 0BSD | 1 |

- **Không có** gói GPL/AGPL/LGPL, không có gói thiếu giấy phép hoặc "UNLICENSED".
- **MPL-2.0 (12 gói)** — toàn bộ là `lightningcss` và các gói nhị phân theo nền tảng của nó (phụ thuộc của Tailwind CSS 4). Chỉ dùng **khi build** (`dev`), không nằm trong bản chạy; không sửa đổi. MPL-2.0 là copyleft mức tệp nên không ảnh hưởng giấy phép Apache-2.0 của mã tự viết.
- `BlueOak-1.0.0` (`graceful-fs`, `lru-cache`), `0BSD` (`tslib`), `ISC`, `BSD-2/3-Clause`: giấy phép cho phép.

## 3. Container image

| Image | Dùng ở | Giấy phép | Ghi chú |
|---|---|---|---|
| `node:22-alpine` | Giai đoạn build của Dockerfile frontend | MIT (Node.js); Alpine: theo từng gói | Base image, không chỉnh sửa |
| `nginx:1.27-alpine` | Giai đoạn chạy của Dockerfile frontend | BSD-2-Clause | Base image, không chỉnh sửa |
| `metabase/metabase:v0.50.33` | `docker-compose.yml` (BI `[D]`) | AGPL-3.0 (Metabase Open Source Edition) | Chạy **độc lập** dưới dạng container, nhúng bằng iframe; **không sửa đổi mã nguồn** |

## 4. Tài nguyên hình ảnh trong kho

| Tệp | Đang được dùng? | Nguồn gốc / giấy phép |
|---|---|---|
| `frontend/public/logo.png` | Có (favicon, màn hình đăng nhập, sidebar) | **Chưa xác minh** — cần nhóm xác nhận tác giả/giấy phép logo |
| `frontend/public/favicon.svg`, `frontend/public/icons.svg` | Không thấy tham chiếu ở bất kỳ tệp nào trong kho | **Chưa xác minh** (có thể đến từ mẫu khởi tạo Vite) |
| `frontend/src/assets/hero.png`, `react.svg`, `vite.svg` | Không thấy tham chiếu ở bất kỳ tệp nào trong kho | **Chưa xác minh**; `react.svg`/`vite.svg` là biểu trưng của dự án React/Vite (mẫu khởi tạo) — nên xóa nếu không dùng |
| `docs/screenshots/*.png` (kho core) | Tài liệu | Ảnh chụp giao diện do nhóm tạo |

## 5. Mục cần nhóm xác nhận

1. Tác giả và giấy phép của `logo.png` và các tệp ảnh/biểu tượng ở mục 4.
2. Xóa các tài nguyên không dùng (`hero.png`, `react.svg`, `vite.svg`, `favicon.svg`, `icons.svg`) để giảm rủi ro thông báo bản quyền.
