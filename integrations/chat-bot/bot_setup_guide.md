<!-- SPDX-License-Identifier: Apache-2.0 -->

# Hướng dẫn Thiết lập Kênh Phê duyệt & Cảnh báo Chat (NV-14)

Tài liệu mô tả cấu hình **Telegram Bot** kết hợp **n8n Event Backbone** cho luồng phê duyệt yêu cầu tài nguyên (`Asset.Requested`) và cảnh báo Kill-switch (`HR.EmployeeOffboarded`).

---

## 1. Biến môi trường (Chỉ lưu ở Core / n8n, KHÔNG đưa vào `/frontend`)

- `TELEGRAM_BOT_TOKEN`: Token bot tạo từ `@BotFather` trên Telegram.
- `TELEGRAM_CHAT_ID`: ID nhóm/kênh phê duyệt của Lead & IT_Admin.
- `INTERNAL_API_TOKEN`: Token nội bộ để n8n gọi `POST /api/v1/internal/requests/{request_id}/decision`.

> **Cảnh báo bảo mật**: Tuyệt đối không đưa `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` hay `INTERNAL_API_TOKEN` vào mã nguồn `/frontend` hoặc biến `VITE_*`.

---

## 2. Luồng tích hợp End-to-End

1. Nhân sự gửi yêu cầu hợp lệ từ Self-service `[H]` (`POST /api/v1/requests`).
2. Backend kiểm tra Poka-yoke (HTTP 422 nếu vượt hạn mức), lưu đơn `PENDING`, ghi `asset_audit_trail` và bắn event JSON tới `N8N_WEBHOOK_URL`.
3. n8n gửi thẻ phê duyệt (xem `message_templates.json`) tới Telegram nhóm Lead kèm 2 nút Inline Keyboard: `APPROVE:{{request_id}}` và `REJECT:{{request_id}}`.
4. Lead bấm nút trên Telegram → Telegram Trigger trên n8n nhận `callback_query` và kiểm tra `from.id` / `chat.id` hợp lệ.
5. n8n gọi `POST /api/v1/internal/requests/{request_id}/decision` kèm header `X-Internal-Token` và `{ "action": "APPROVE" | "REJECT", "approver_username": "..." }`.
6. Backend xác minh trạng thái đơn còn `PENDING` (chống duyệt lặp / replay khi đơn đã `APPROVED`, `PROVISIONED`, `REVOKED`), cập nhật DB và kích hoạt `plugin-infra-provisioner`.
7. Frontend (`Approvals.tsx` và `SelfServicePage.tsx`) hiển thị trạng thái mới từ Backend khi làm mới.
