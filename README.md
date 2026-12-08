<!-- SPDX-License-Identifier: Apache-2.0 -->

# itasset-dxos-frontend — Lớp 2: Cổng giao diện H-P-D-I, Metabase BI & Chat-Bot

[![License](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![React](https://img.shields.io/badge/React-19.3-61dafb.svg)](#2-kiến-trúc--công-nghệ-sử-dụng)
[![Frontend CI](https://img.shields.io/badge/CI-GitHub%20Actions-16a34a.svg)](#45-kiểm-thử--kiểm-định-ci-cục-bộ)

## 1. Tổng quan & Vai trò nghiệp vụ

`itasset-dxos-frontend` là **Lớp 2 (Cổng tương tác người dùng H-P-D-I, Business Intelligence & Chat-Bot)** trong kiến trúc 3 tầng của hệ thống **ITAsset & FinOps DX-OS** (OLP PMNM 2026). Kho lưu trữ cung cấp giao diện web tập trung cho 4 vai trò nghiệp vụ, đi kèm cụm Metabase BI chỉ đọc và bộ mẫu thông báo phê duyệt Telegram qua n8n.

### Phân rã 4 không gian nghiệp vụ H-P-D-I (khớp `frontend/src/config/navigation.ts`)

| Không gian | Đường dẫn | Vai trò được phép | Nghiệp vụ thực tế |
| :--- | :--- | :--- | :--- |
| **Tổng quan (`HOME`)** | `/` | Tất cả vai trò đã đăng nhập | Hiển thị thông tin phiên đăng nhập, số liệu tổng quan theo vai trò từ `GET /api/v1/dashboard/summary` và lối tắt vào các phân hệ được cấp quyền |
| **`[H]` Cổng Cá nhân (Self-Service)** | `/self-service` | `Staff`, `Lead`, `IT_Admin` | Xem tài sản được cấp kèm nhãn hạn dùng TTL (`EXPIRING` / `EXPIRED`), bộ lọc tức thì `[Tất cả \| Tài sản của tôi]` (`?mine=true` cho `Lead`, `IT_Admin`, `FinOps`, ẩn với `Staff`), gửi yêu cầu gia hạn, tạo đơn xin cấp Sandbox / SaaS có báo giá thời gian thực (`GET /api/v1/sandbox/quote`) và hiển thị phản hồi chặn Poka-yoke (`HTTP 422`) |
| **`[P]` Quy trình & Nhân sự (Process & People)** | `/process` | `Lead`, `IT_Admin` | Trung tâm phê duyệt đơn cấp phát (`Approvals`), quy trình Offboarding nhân sự kích hoạt kill-switch (`StaffOffboard` — chỉ `IT_Admin`) và tra cứu/kiểm chứng sổ cái kiểm toán SHA-256 (`AuditLedger`) |
| **`[D]` Phân tích Chi phí (FinOps Analytics)** | `/analytics` | `FinOps` | Thống kê chi phí theo phòng ban giữ nguyên tiền tệ gốc, phân tích Shadow IT / tài sản vô chủ và nhúng trực tiếp bảng điều khiển Metabase BI qua JWT ký phía Backend (`GET /api/v1/analytics/embedded-url`, Skeleton Loading, `EmbedToolbar` Làm mới & Toàn màn hình, tự gia hạn token trước 10 phút) |
| **`[I]` Trợ lý FinOps AI (FinOps Intelligence)** | `/finops-ai` | `FinOps`, `IT_Admin` | Giám sát trạng thái cắm nóng `plugin-finops-ai`, kích hoạt quét tối ưu chi phí, lọc & xuất CSV khuyến nghị `OPEN`, thực thi thu hồi 1 chạm, **Tab Hóa đơn & Bảng kê FinOps QĐ 1450** (kiểm soát Poka-yoke 422, hiển thị trung thực `CHƯA KÝ SỐ`, In A4, xuất PDF MinIO Presigned URL 2 giờ) và hỏi đáp với `FinOpsChatbot` |

> [!NOTE]
> Frontend chỉ thực hiện kiểm soát hiển thị và điều hướng theo vai trò đọc từ JWT Keycloak (`Staff`, `Lead`, `IT_Admin`, `FinOps`). Lớp thực thi bảo mật và phân quyền dữ liệu thực tế nằm tại Apache APISIX, FastAPI Backend và PostgreSQL RLS.

### Vị trí trong hệ sinh thái

| Lớp | Repository | Vai trò |
| :--- | :--- | :--- |
| Lớp 1 | [`itasset-dxos-core`](https://github.com/Olympic-OpenSource/itasset-dxos-core) | Hạ tầng lõi: PostgreSQL 16, Keycloak 25, APISIX 3.9, MinIO, n8n trên mạng `dxos-net` |
| Lớp 2 | **`itasset-dxos-frontend`** (kho này) | Web Portal React 19 (SPA), cấu hình Metabase BI (`bi/metabase/`) và mẫu Telegram Bot (`integrations/chat-bot/`) |
| Lớp 3 | [`itasset-dxos-backend`](https://github.com/Olympic-OpenSource/itasset-dxos-backend) | FastAPI nghiệp vụ, 3 plugin cắm/rút nóng và bộ dữ liệu mở |
| Tài liệu | [`itasset-document`](https://github.com/Olympic-OpenSource/itasset-document) | Cổng tài liệu kỹ thuật MkDocs (GitHub Pages) |

---

## 2. Kiến trúc & Công nghệ sử dụng

### 2.1. Danh mục dịch vụ Docker (`docker-compose.yml` & `bi/metabase/docker-compose.metabase.yml`)

Cả hai dịch vụ đều gắn vào mạng Docker ngoài `dxos-net` (`external: true`).

| Service | Container | Image / Build | Cổng host | RAM tối đa | Ghi chú vận hành |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `itasset-frontend` | `itasset-frontend` | Multi-stage `./frontend/Dockerfile` (`node:22-alpine` → `nginx:1.27-alpine`) | `${FRONTEND_PORT:-3000}` → `80` | `128M` | Phục vụ bản build SPA qua Nginx có `try_files $uri $uri/ /index.html`; truyền 6 biến `VITE_*` qua `build.args` |
| `metabase` *(tùy chọn)* | `itasset-metabase` | `metabase/metabase:v0.50.33` | `${METABASE_PORT:-3002}` → `3000` | `768M` (`-Xmx512m`) | Kết nối PostgreSQL qua tài khoản chỉ đọc `readonly_user`; lưu metadata tại volume `metabase_data` (H2) |

Chế độ phát triển cục bộ (`npm run dev`): chạy Vite dev server tại cổng `5173`.

### 2.2. Công nghệ & phiên bản (`frontend/package.json`)

| Thành phần | Gói & Phiên bản | Vai trò |
| :--- | :--- | :--- |
| UI Framework | `react@^19.3.1`, `react-dom@^19.3.1`, `typescript@~7.0.2` | Ứng dụng SPA Light Mode chuẩn Enterprise SaaS |
| Build & Styling | `vite@^8.4.0`, `@vitejs/plugin-react@^6.3.0`, `tailwindcss@^4.3.5`, `@tailwindcss/vite@^4.3.5`, `lucide-react@^1.85.0` | Biên dịch ESM nhanh, design tokens Tailwind v4 |
| Routing & HTTP | `react-router-dom@^7.18.7`, `axios@^1.21.1` | Điều hướng SPA, HTTP client tự gắn `Bearer JWT` và làm mới token |
| Xác thực SSO | `keycloak-js@^26.2.5` | Public Client, Authorization Code + **PKCE S256**, khởi tạo singleton chống chạy lặp trong React StrictMode |
| Kiểm thử & Lint | `vitest@^5.1.2`, `@testing-library/react@^16.3.3`, `@testing-library/jest-dom@^8.0.0`, `jsdom@^31.0.1`, `oxlint@^1.94.0` | Kiểm thử unit/component và kiểm tra tĩnh |

### 2.3. Biến môi trường công khai (`VITE_*`)

Toàn bộ cấu hình máy khách đọc qua `frontend/src/config/env.ts` từ `import.meta.env`. Không lưu Client Secret, mật khẩu DB hoặc `METABASE_EMBEDDING_SECRET_KEY` trong các biến `VITE_*`.

| Biến | Giá trị mặc định (`.env.example`) | Ý nghĩa |
| :--- | :--- | :--- |
| `VITE_KEYCLOAK_URL` | `http://localhost:8080` | URL máy chủ Keycloak SSO |
| `VITE_KEYCLOAK_REALM` | `itasset-core` | Tên Realm Keycloak |
| `VITE_KEYCLOAK_CLIENT_ID` | `frontend-web` | Public Client ID (PKCE S256) |
| `VITE_API_BASE_URL` | `http://localhost:9080/api/v1` | URL gốc API Gateway (APISIX) |
| `VITE_METABASE_BASE_URL` | `http://localhost:3002` | URL gốc giao diện Metabase BI |
| `VITE_METABASE_DASHBOARD_URL` | *(trống)* | URL dashboard nhúng công khai (tùy chọn; để trống để dùng Signed Embedding JWT từ Backend) |
| `VITE_ANALYTICS_EMBED_MOCK` | `false` | Bật `true` chỉ khi cần phát triển giao diện `/analytics` song song không cần Backend ký JWT |
| `FRONTEND_PORT` | `3000` | Cổng host ánh xạ vào cổng `80` của Nginx trong `docker-compose.yml` |

> [!WARNING]
> Vite nhúng các biến `VITE_*` vào bundle JavaScript tại **thời điểm build**. Khi thay đổi địa chỉ Keycloak/APISIX (ví dụ triển khai lên VPS hoặc domain riêng), bắt buộc chạy lại `docker compose up -d --build` (hoặc truyền `--build-arg`).
> Trình duyệt chỉ kích hoạt **Web Crypto API** (cần thiết cho PKCE S256) trên `https://` hoặc `http://localhost`; khi triển khai trên máy chủ công khai cần cấu hình HTTPS.

---

## 3. Cấu trúc thư mục

```text
itasset-dxos-frontend/
├── .github/
│   ├── CODEOWNERS
│   └── workflows/ci.yml              # Frontend CI: Gitleaks, SPDX, lint/tsc/vitest/build, Metabase unittest, Docker Buildx, optional Vercel CD
├── bi/metabase/
│   ├── docker-compose.metabase.yml   # Dịch vụ Metabase v0.50.33 trên mạng dxos-net (:3002)
│   ├── queries.sql                   # 8 truy vấn chỉ đọc cho 4 nhóm biểu đồ (chart1/1b, chart2/2b, chart3/3b, chart4/4b)
│   ├── provision_metabase.py         # Kịch bản tự động tạo nguồn dữ liệu (readonly_user) & dashboard Metabase
│   ├── test_provision_metabase.py    # Unit test kiểm tra SQL chỉ đọc & chặn role có đặc quyền
│   ├── DATA_MAPPING.md               # Ánh xạ cột CSDL sang chỉ số BI
│   └── dashboard_setup.md            # Hướng dẫn thiết lập dashboard Metabase
├── docs/
│   ├── DAY2_VERIFICATION.md          # Kịch bản kiểm chứng chức năng [H] và [P]
│   ├── FINOPS_AI_CENTER_CONTRACT.md  # Hợp đồng giao diện FinOps AI Center
│   └── FINOPS_GROQ_CHAT_CONTRACT.md  # Hợp đồng giao diện hội thoại FinOps Assistant
├── frontend/
│   ├── public/                       # logo.png, favicon.svg, icons.svg
│   ├── src/
│   │   ├── api/                      # client.ts (Axios + JWT), endpoints.ts, analytics.ts, dashboard.ts, finops.ts, invoices.ts, processAudit.ts, selfService.ts, types.ts
│   │   ├── app/                      # App.tsx, providers.tsx, router.tsx
│   │   ├── auth/                     # keycloak.ts (singleton PKCE S256), AuthProvider.tsx, ProtectedRoute.tsx, permissions.ts, useAuth.ts
│   │   ├── components/               # common/, feedback/, layout/, analytics/ (EmbedToolbar), finops/ (InvoiceBillingTab, PokaYokeAlertModal, printInvoice)
│   │   ├── config/                   # env.ts, navigation.ts
│   │   ├── layouts/                  # MainLayout.tsx
│   │   ├── pages/                    # Home/, Login/, SelfService/ [H], Process/ [P], Analytics/ [D], FinOpsAI/ [I], Forbidden/, NotFound/
│   │   ├── services/                 # analyticsService.ts (gọi /analytics/embedded-url, fallback & auto-renew)
│   │   ├── styles/                   # index.css (design tokens Light Mode)
│   │   ├── test/                     # setup.ts
│   │   └── types/                    # auth.ts
│   ├── Dockerfile                    # Multi-stage node:22-alpine -> nginx:1.27-alpine
│   ├── nginx.conf                    # Gzip, cache /assets/, SPA fallback /index.html
│   ├── package.json                  # Scripts dev, build, lint, test, preview
│   ├── vercel.json                   # SPA rewrite & security headers cho Vercel
│   ├── vite.config.ts                # Cấu hình Vite
│   └── vitest.config.ts              # Cấu hình Vitest (jsdom + env test mặc định)
├── integrations/chat-bot/
│   ├── bot_setup_guide.md            # Hướng dẫn tích hợp Telegram Bot với n8n Webhook
│   └── message_templates.json        # Mẫu thẻ Inline Keyboard phê duyệt qua Telegram
├── scripts/
│   └── check_spdx.sh                 # Kiểm tra header SPDX-License-Identifier: Apache-2.0
├── .env.example                      # Biến môi trường mẫu ở gốc kho (Frontend + Metabase + Telegram)
├── CHANGELOG.md                      # Lịch sử phiên bản (v1.0.0 -> v1.1.0)
├── THIRD_PARTY_LICENSES.md           # Hồ sơ giấy phép thư viện bên thứ ba
├── docker-compose.yml                # Dịch vụ itasset-frontend trên mạng dxos-net
├── vercel.json                       # Cấu hình Vercel ở gốc kho
├── LICENSE                           # Apache License 2.0
└── README.md
```

---

## 4. Hướng dẫn triển khai & Kiểm thử (Building From Source)

### 4.1. Yêu cầu môi trường

- Node.js `>= 20` (CI chạy Node `24`) và `npm >= 10` cho chế độ phát triển cục bộ.
- Docker Engine `>= 24.0` và Docker Compose v2 (khi đóng gói Nginx hoặc chạy Metabase BI trên mạng `dxos-net`).
- Hạ tầng `itasset-dxos-core` và `itasset-dxos-backend` đang chạy trên `dxos-net`.

### 4.2. Chạy chế độ phát triển cục bộ (Vite Dev Server)

```bash
cd frontend
cp .env.example .env
npm ci
npm run dev
```

Truy cập cổng giao diện tại `http://localhost:5173`.

### 4.3. Khởi chạy bằng Docker Compose (Nginx + mạng `dxos-net`)

```bash
cp .env.example .env
docker compose up -d --build
```

Mặc định truy cập tại `http://localhost:3000` (hoặc cổng đặt trong `FRONTEND_PORT`). Kho này cũng được tự động gọi khi chạy `scripts/start-all.sh` / `scripts/start-all.ps1` từ `itasset-dxos-core`.

Khởi chạy thêm Metabase BI (tùy chọn):

```bash
docker compose -f bi/metabase/docker-compose.metabase.yml up -d
```

### 4.4. Kiểm tra Healthcheck xác nhận hoạt động

```bash
# Container Frontend (cổng mặc định 3000)
curl -fsS -I http://localhost:3000/
# Kiểm tra SPA fallback trên route con (kỳ vọng HTTP 200 trả về index.html)
curl -fsS -I http://localhost:3000/self-service

# Metabase BI (nếu bật)
curl -fsS http://localhost:3002/api/health
```

### 4.5. Kiểm thử & kiểm định CI cục bộ

Workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) gồm 4 job: `Secret Scan (Gitleaks)`, `Lint, Typecheck, Test & Build`, `Docker Build Smoke Check` và `Deploy Frontend to Vercel` (chỉ thực thi trên `main` khi cấu hình secret `VERCEL_TOKEN`; khi không có `VERCEL_TOKEN`, bước này tự bỏ qua mà không làm fail CI để tương thích với Vercel Git Integration).

```bash
# Kiểm tra SPDX ở gốc kho
bash scripts/check_spdx.sh

# Kiểm tra unit test cấu hình Metabase BI
python3 -m unittest discover -s bi/metabase -p "test_*.py" -v

# Lint, kiểm tra kiểu TypeScript, Vitest và build production
cd frontend
npm ci
npm run lint
npx tsc --noEmit
npm test -- --run
npm run build
```

---

## 5. Liên kết hệ sinh thái & Giấy phép

### 5.1. Liên kết

| Repository | Liên kết |
| :--- | :--- |
| Core (Lớp 1) | https://github.com/Olympic-OpenSource/itasset-dxos-core |
| Backend (Lớp 3) | https://github.com/Olympic-OpenSource/itasset-dxos-backend |
| Frontend (Lớp 2) | https://github.com/Olympic-OpenSource/itasset-dxos-frontend |
| Tài liệu | https://github.com/Olympic-OpenSource/itasset-document · https://olympic-opensource.github.io/itasset-document/ |

### 5.2. Giấy phép

Toàn bộ mã nguồn, cấu hình Nginx/Docker, truy vấn SQL và kịch bản trong `itasset-dxos-frontend` được phát hành dưới giấy phép [Apache License 2.0](LICENSE) (`SPDX-License-Identifier: Apache-2.0`).

### Định hướng phát triển (Roadmap)

Các hạng mục sau **chưa có trên nhánh `main`**:

- Phân trang và lọc phía máy chủ cho bảng khuyến nghị FinOps AI (hiện thực hiện lọc cục bộ trên tập dữ liệu trả về từ API).
- Chuyển đổi bật/tắt plugin FinOps AI trực tiếp từ giao diện web (hiện quản lý qua Docker Compose profile `plugin-finops`).
- Giao diện đa ngôn ngữ (i18n Anh/Việt đầy đủ).
