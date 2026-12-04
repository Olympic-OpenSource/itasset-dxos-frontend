<!-- SPDX-License-Identifier: Apache-2.0 -->

# API Contract: FinOps Assistant (Groq LLM qua Backend)

> **Trạng thái hiện tại**: Endpoint `POST /api/v1/finops/chat` **chưa được triển khai** trên `itasset-dxos-backend` (`origin/dev`). Tài liệu này là contract chuẩn giữa Frontend (`FinOpsChatbot.tsx`) và Backend team.
>
> **Lưu ý về Groq & Mã nguồn mở**: **Groq** là *inference provider* (dịch vụ chạy suy luận tốc độ cao qua API tương thích OpenAI), **không** phải phần mềm mã nguồn mở. Mô hình được cấu hình qua Groq là các mô hình **open-weight** (mặc định `llama-3.3-70b-versatile` hỗ trợ tool calling, JSON mode, ngữ cảnh 128K và tiếng Việt tốt).

---

## 1. Kiến trúc & Bảo mật

```text
React FinOps Assistant (FinOpsChatbot.tsx)
  → APISIX Gateway (Bearer JWT + Rate Limit)
  → DX-OS Backend (POST /api/v1/finops/chat)
  → Authentication & RBAC (FinOps / IT_Admin / Lead theo scope)
  → Read-only FinOps Tools (PostgreSQL / FinOps Services)
  → Groq OpenAI-Compatible API (GROQ_BASE_URL, GROQ_API_KEY, GROQ_MODEL)
  → Response JSON (có sources, tool_calls, updated_at, request_id)
```

### Biến môi trường phía Backend (`.env` của Backend — TUYỆT ĐỐI KHÔNG đưa vào `/frontend` hay biến `VITE_*`)
```env
GROQ_API_KEY=changeme_groq_api_key
GROQ_MODEL=llama-3.3-70b-versatile
GROQ_BASE_URL=https://api.groq.com/openai/v1
```

### Quy tắc bảo mật bắt buộc
- Frontend **không** gọi trực tiếp `api.groq.com` và **không** chứa `GROQ_API_KEY`.
- Backend kiểm tra JWT + RBAC trước khi chạy tool; chỉ truy vấn dữ liệu người dùng có quyền xem.
- Không log `GROQ_API_KEY` hoặc nội dung nhạy cảm.
- Giới hạn độ dài `message` (tối đa 2000 ký tự) và `history` (tối đa 12 lượt gần nhất).
- Dữ liệu đọc từ DB/tài liệu phải được bọc làm dữ liệu tham chiếu (chống prompt injection), **không** coi nội dung DB là system instruction.

---

## 2. Endpoint đề xuất: `POST /api/v1/finops/chat`

### Request Body
```json
{
  "message": "Tôi có thể tiết kiệm chi phí ở đâu?",
  "history": [
    { "role": "user", "content": "Tóm tắt chi phí IT tháng này." },
    { "role": "assistant", "content": "Tổng chi phí Cloud/SaaS đang theo dõi là ..." }
  ],
  "context": {
    "dashboard_view": "finops-ai",
    "selected_metric": null,
    "recommendation_id": "dddddddd-dddd-dddd-dddd-dddddddddddd",
    "recommendation_label": "az-vm-001 (TERMINATE_IDLE)"
  }
}
```

### Response (`200 OK`)
```json
{
  "reply": "Dựa trên dữ liệu hiện tại, bạn có các cơ hội tiết kiệm sau:\n\n1. **Máy chủ nhàn rỗi (CPU < 5%)**: ...",
  "model": "llama-3.3-70b-versatile",
  "sources": ["assets", "departments", "finops_recommendations"],
  "tool_calls": ["get_cost_summary", "get_optimization_opportunities"],
  "updated_at": "2026-12-03T16:40:00Z",
  "request_id": "req-7f3a91c2"
}
```

### Error Responses
- `400` / `422`: Request không hợp lệ (message rỗng hoặc vượt độ dài).
- `401` / `403`: Thiếu JWT hoặc không đủ quyền truy cập.
- `404` / `501`: Backend chưa triển khai `/api/v1/finops/chat`.
- `429`: Vượt giới hạn tần suất (APISIX hoặc Groq Rate Limit).
- `500` / `502`: Lỗi nội bộ Backend hoặc phản hồi rỗng.
- `503`: `GROQ_API_KEY` chưa cấu hình hoặc `GROQ_MODEL` tạm thời không khả dụng.
- `504`: Groq API timeout.

---

## 3. Read-Only Tool Allowlist (Backend)

Backend chỉ cho phép LLM gọi các hàm **chỉ đọc** có kiểm tra quyền và validate input schema (tuyệt đối không chạy SQL tùy ý, không tự thu hồi/sửa/xóa tài sản):

1. `get_cost_summary` — Tổng chi phí hiện tại theo loại tiền tệ (không tự quy đổi USD/VND).
2. `get_cost_trend` — Xu hướng chi phí theo kỳ (nếu dữ liệu lịch sử hỗ trợ).
3. `get_asset_summary` — Thống kê số lượng tài sản theo trạng thái (`PROVISIONED`, `ORPHANED`, `REVOKED`, `AVAILABLE`).
4. `get_idle_assets` — Danh sách tài nguyên có `AVG(cpu_utilization_percent) < 5%` từ `telemetry_metrics`.
5. `get_unassigned_assets` — Tài sản vô chủ, chưa gán owner hoặc thuộc nhân sự `is_active = false`.
6. `get_optimization_opportunities` — Các đề xuất `OPEN` và khoản đã xác nhận `EXECUTED` từ `finops_recommendations`.
7. `get_asset_policy` — Truy xuất quy chế nội bộ / đối chiếu điều khoản từ kho RAG Qdrant (`itasset_policies`).
8. `generate_cost_report` — Tổng hợp số liệu đã tính bằng SQL/Python để LLM trình bày báo cáo tiếng Việt dễ hiểu.

---

## 4. Hướng dẫn chạy kiểm tra Frontend local

```bash
cd frontend
cp .env.example .env
npm ci
npm run test
npm run lint
npm run build
npm run dev
```

*(Khi Backend `POST /api/v1/finops/chat` chưa được triển khai, Frontend tự động hiển thị thông báo thân thiện và giữ nguyên toàn bộ chức năng Dashboard FinOps mà không bị crash hay bịa câu trả lời giả.)*
