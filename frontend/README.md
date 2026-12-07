<!-- SPDX-License-Identifier: Apache-2.0 -->

# ITAsset & FinOps DX-OS – Frontend

Cổng giao diện người dùng (Lớp 2) theo kiến trúc **H-P-D-I** cho hệ thống quản trị tài sản CNTT và tối ưu chi phí doanh nghiệp **IT Asset & FinOps DX-OS – OLP PMNM 2026**.

---

## 1. Mục tiêu và phạm vi (Ngày 1 – NV-11)

- Khung ứng dụng web **Enterprise SaaS (Light Mode mặc định)** với Sidebar H-P-D-I, Header, MainLayout và responsive trên Desktop / Tablet / Mobile.
- Tích hợp **Keycloak SSO** bằng `keycloak-js` (Public Client, Authorization Code Flow + **PKCE S256**, không lưu Client Secret ở trình duyệt, không lưu token vào `localStorage`).
- **Phân quyền hiển thị theo vai trò (RBAC)** cho 4 vai trò chính thức: `Staff`, `Lead`, `IT_Admin`, `FinOps` (đọc từ `realm_access.roles` và `resource_access[clientId].roles`).
- **API Client tập trung** (`Axios`) gửi request qua **APISIX API Gateway**, tự động đính kèm `Authorization: Bearer <token>`, làm mới token và xử lý `401`, `403`, `timeout`, lỗi mạng.
- Đóng gói Docker (`node:22-alpine` → `nginx:1.27-alpine`) với cấu hình **Nginx SPA fallback**.

> **Lưu ý phạm vi**: Các chức năng nghiệp vụ chi tiết (biểu mẫu tài sản, phê duyệt, Metabase BI, FinOps AI Qdrant/Ollama) thuộc phạm vi Ngày 2–3. Frontend chỉ kiểm soát hiển thị/điều hướng; Backend & APISIX mới là lớp thực thi bảo mật thực tế.

---

## 2. Công nghệ sử dụng

- **React 19** + **TypeScript** + **Vite**
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **React Router v7**
- **keycloak-js** (`PKCE S256`)
- **Axios**
- **Lucide React**
- **Vitest** + **React Testing Library** + **Oxlint**

---

## 3. Cấu trúc thư mục

```text
frontend/
├── public/
├── src/
│   ├── api/                 # Axios client, endpoints, API error types & tests
│   ├── app/                 # App bootstrap, providers, router
│   ├── auth/                # Keycloak singleton, AuthProvider, useAuth, permissions, ProtectedRoute & tests
│   ├── components/
│   │   ├── common/          # PageHeader, PlaceholderCard, RoleBadge
│   │   ├── feedback/        # LoadingScreen, AuthErrorScreen
│   │   └── layout/          # Sidebar, Header
│   ├── config/              # Đọc biến môi trường (env.ts) & cấu hình menu H-P-D-I
│   ├── layouts/             # MainLayout responsive
│   ├── pages/               # Login, Home, SelfService [H], Process [P], Analytics [D], FinOpsAI [I], 403, 404
│   ├── styles/              # Design tokens Light Mode & Tailwind
│   ├── test/                # Vitest setup
│   ├── types/               # TypeScript interfaces cho auth & roles
│   └── main.tsx
├── .dockerignore
├── .env.example
├── Dockerfile
├── nginx.conf
├── package.json
├── tsconfig.json
├── vite.config.ts
└── vitest.config.ts
```

---

## 4. Cài đặt và chạy cục bộ

### Yêu cầu môi trường
- Node.js `>= 20` (khuyến nghị Node 22+)
- npm `>= 10`
- Docker (tùy chọn khi build/chạy container Nginx)

### Cài đặt & chạy Dev

```bash
cd frontend
cp .env.example .env
npm ci
npm run dev
```

Ứng dụng chạy tại: `http://localhost:5173`

*(Trên Windows PowerShell nếu `npm.ps1` bị chặn execution policy, dùng `npm.cmd` thay cho `npm`.)*

---

## 5. Cấu hình biến môi trường (`.env`)

Chỉ sử dụng các biến `VITE_*` công khai; **tuyệt đối không đưa Client Secret, mật khẩu hoặc token vào `.env` của Frontend**:

```env
VITE_KEYCLOAK_URL=http://localhost:8080
VITE_KEYCLOAK_REALM=itasset-core
VITE_KEYCLOAK_CLIENT_ID=frontend-web
VITE_API_BASE_URL=http://localhost:9080/api/v1
VITE_METABASE_BASE_URL=http://localhost:3002
VITE_METABASE_DASHBOARD_URL=
VITE_ANALYTICS_EMBED_MOCK=false
```

### Nhúng trực tiếp Metabase BI (`/analytics`, v1.1)
- **Giao ước API Contract:** `GET /api/v1/analytics/embedded-url` (truyền `Authorization: Bearer <token>`) trả về `{ iframe_url, expires_in, dashboard_id }`; dịch vụ trong `src/services/analyticsService.ts` tự tương thích lùi với `/api/v1/analytics/metabase/embed` nếu Backend chưa nâng cấp.
- **Chế độ Mock song song:** đặt `VITE_ANALYTICS_EMBED_MOCK=true` hoặc khai báo URL fallback `VITE_METABASE_DASHBOARD_URL` trong `frontend/.env` để phát triển và kiểm thử giao diện `/analytics` (Iframe `>= 750px`, Skeleton Loading, nút `Làm mới dữ liệu`, `Mở toàn màn hình`, bộ đếm tự gia hạn token trước khi hết hạn `10` phút) mà không phụ thuộc Backend ký JWT.
- **Chế độ tích hợp:** giữ `VITE_ANALYTICS_EMBED_MOCK=false` và để trống `VITE_METABASE_DASHBOARD_URL` để dùng URL nhúng do Backend cấp. `dashboard_id` có thể là số hoặc mã thực thể dạng chuỗi. Backend cấu hình `METABASE_EMBEDDING_SECRET` theo [hướng dẫn Signed Embedding](https://github.com/Olympic-OpenSource/itasset-dxos-backend/blob/dev/docs/METABASE_SIGNED_EMBEDDING_SETUP.md).

---

## 6. Cấu hình Keycloak & API Gateway cần Core / Backend cung cấp

### Keycloak (Nhóm Core)
- **Realm**: `itasset-core`
- **Client ID**: `frontend-web` (Access Type: **Public**, Standard Flow Enabled, **PKCE S256**)
- **Valid Redirect URIs**: `http://localhost:5173/*`, `http://localhost:3001/*` (hoặc cổng triển khai thực tế)
- **Web Origins**: `http://localhost:5173`, `http://localhost:3001` (hoặc `+`)
- **Role mapping**: Xác nhận vị trí gán 4 role `Staff`, `Lead`, `IT_Admin`, `FinOps` (`realm_access.roles` hay `resource_access['frontend-web'].roles`).

### APISIX API Gateway & Backend
- **Gateway Base URL**: `http://localhost:9080/api/v1`
- Cấu hình CORS cho phép origin Frontend và header `Authorization`.
- Endpoint `/health`, `/me` và OpenAPI contract cho các phân hệ H-P-D-I (chờ Backend bàn giao).

---

## 7. Build, Kiểm thử & Docker

```bash
# Kiểm thử unit & component (Vitest)
npm run test

# Kiểm tra lint (Oxlint)
npm run lint

# Kiểm tra TypeScript và build production
npm run build
```

### Chạy bằng Docker (Nginx SPA fallback)

```bash
docker build -t itasset-frontend ./frontend
docker run --rm -p 3001:80 itasset-frontend
```

Truy cập `http://localhost:3001` (hỗ trợ refresh trực tiếp trên các route con như `/self-service`, `/process`, `/analytics`, `/finops-ai`).

---

## 8. Các lỗi phổ biến khi kiểm tra

- **Hiển thị *"Không thể kết nối Keycloak SSO"***: Dịch vụ Keycloak tại `VITE_KEYCLOAK_URL` chưa chạy hoặc sai Realm/URL.
- **Lỗi CORS / Redirect URI khi đăng nhập**: Kiểm tra `Valid Redirect URIs` và `Web Origins` của client `frontend-web` trong Keycloak.
- **Tài khoản đăng nhập xong nhưng không thấy menu H-P-D-I**: Kiểm tra người dùng đã được gán đúng 1 trong 4 role (`Staff`, `Lead`, `IT_Admin`, `FinOps`) trong token JWT hay chưa.
