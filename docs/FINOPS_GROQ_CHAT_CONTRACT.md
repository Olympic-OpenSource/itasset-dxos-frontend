<!-- SPDX-License-Identifier: Apache-2.0 -->

# Đề xuất API Contract: FinOps AI Chatbot (Groq API)

> **Trạng thái**: Đề xuất tích hợp gửi nhóm Backend (`itasset-dxos-backend`). Frontend **không** gọi trực tiếp Groq và **không** chứa `GROQ_API_KEY`.

---

## 1. Kiến trúc & Bảo mật

```text
React FinOpsChatbot
  → APISIX Gateway (Bearer JWT + Rate Limit)
  → DX-OS Backend (POST /api/v1/finops/chat)
  → Groq API (https://api.groq.com/openai/v1, GROQ_API_KEY, GROQ_MODEL)
```

### Biến môi trường phía Backend (`.env` của Backend, KHÔNG đưa vào `/frontend`)
```env
GROQ_API_KEY=changeme_groq_api_key
GROQ_MODEL=llama-3.3-70b-versatile
GROQ_BASE_URL=https://api.groq.com/openai/v1
```

---

## 2. Endpoint đề xuất: `POST /api/v1/finops/chat`

### Request Body
```json
{
  "message": "Phòng ban nào đang tiêu nhiều nhất?",
  "history": [
    { "role": "user", "content": "Chi phí Cloud tháng này là bao nhiêu?" },
    { "role": "assistant", "content": "Tổng chi phí theo dữ liệu hiện có là ..." }
  ],
  "context": {
    "recommendation_id": "dddddddd-dddd-dddd-dddd-dddddddddddd"
  }
}
```

### Response (`200 OK`)
```json
{
  "reply": "Theo dữ liệu hiện tại, phòng Engineering có chi phí cao nhất...",
  "model": "llama-3.3-70b-versatile",
  "sources": ["assets", "departments", "finops_recommendations"],
  "tool_calls": ["get_cost_by_department"],
  "updated_at": "2026-12-03T00:10:00Z"
}
```

### Error Responses
- `401` / `403`: Thiếu JWT hoặc không có quyền `FinOps` / `IT_Admin`.
- `429`: Vượt rate limit của APISIX hoặc Groq API.
- `503`: `GROQ_API_KEY` chưa cấu hình hoặc `GROQ_MODEL` tạm thời không khả dụng.
- `504`: Groq API timeout.

---

## 3. Tool / Function Calling Allowlist (Backend)

Backend chỉ cho phép LLM gọi các hàm đọc dữ liệu đã xác thực quyền (tuyệt đối không sinh SQL tùy ý, không tự thu hồi tài nguyên):
1. `get_finops_cost_summary`
2. `get_cost_by_department`
3. `get_idle_resources`
4. `get_ownerless_assets`
5. `get_recommendation_details`
6. `get_savings_estimate`
