<!-- SPDX-License-Identifier: Apache-2.0 -->

# API Contract & Integration Spec: FinOps AI Center

> Tài liệu đối chiếu giữa **FinOps AI Center** (`itasset-dxos-frontend`) và `itasset-dxos-backend`.

---

## 1. Các Endpoint đã có trong Backend (`itasset-dxos-backend/app/main.py`)

| Endpoint | Method | Chức năng | Trạng thái Frontend |
|---|---|---|---|
| `/api/v1/finops/status` | `GET` | Kiểm tra plugin `plugin-finops-ai` và trả `{ online, total_savings_usd, items }` | Đã tích hợp (polling 3s) |
| `/api/v1/finops/recommendations` | `GET` | Trả danh sách khuyến nghị FinOps kèm `asset_tag`, `asset_name`, `asset_type` | Đã tích hợp |
| `/api/v1/finops/scan` | `POST` | Kích hoạt `plugin-finops-ai /analyze` (Ollama + Qdrant), timeout 180s | Đã tích hợp (`Quét ngay`) |
| `/api/v1/finops/execute/{rec_id}` | `POST` | Thực thi thu hồi 1 chạm có xác nhận, chuyển `EXECUTED` + `REVOKED` + ghi SHA-256 | Đã tích hợp (`FinOps` / `IT_Admin`) |

---

## 2. Các Endpoint còn thiếu ở Backend (Đề xuất cho Backend Team)

Frontend **không** giả lập hoặc tự suy diễn các chức năng sau:

1. **Quản lý Plugin Enable / Disable trên UI:**
   - Đề xuất: `POST /api/v1/finops/plugin/toggle` `{ enabled: boolean }` (Admin only).
   - Hiện tại: Bật/tắt plugin thực hiện qua Docker Compose profile `plugin-finops`.
2. **Workflow Approve / Reject / Review riêng biệt:**
   - Đề xuất: `POST /api/v1/finops/recommendations/{rec_id}/decision` `{ action: "APPROVE" | "REJECT" | "REVIEW", comment?: string }`.
   - Hiện tại: Backend chỉ hỗ trợ 2 trạng thái chính `OPEN` → `EXECUTED` qua `/finops/execute/{rec_id}`, nên thẻ `Approved Savings` hiển thị rõ trạng thái chưa tách bước Approved.
3. **Server-side Pagination & Filtering:**
   - Đề xuất: `GET /api/v1/finops/recommendations?status=&priority=&category=&q=&limit=20&offset=0`.
   - Hiện tại: Frontend lọc cục bộ trên danh sách đã tải và hiển thị rõ giới hạn này.
4. **Asynchronous Reclaim Job Status:**
   - Đề xuất: `GET /api/v1/finops/jobs/{job_id}` `{ job_id, status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED", audit_hash? }`.
5. **FinOps Assistant Chat API:**
   - Xem chi tiết tại [FINOPS_GROQ_CHAT_CONTRACT.md](./FINOPS_GROQ_CHAT_CONTRACT.md) (`POST /api/v1/finops/chat`).
