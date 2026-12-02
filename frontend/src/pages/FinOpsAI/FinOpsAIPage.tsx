// SPDX-License-Identifier: Apache-2.0
import { Bot } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { PlaceholderCard } from '../../components/common/PlaceholderCard';

export function FinOpsAIPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        spaceTag="[I] FINOPS INTELLIGENCE"
        title="Trợ lý FinOps AI"
        description="Hiển thị các đề xuất tối ưu chi phí và phát hiện tài nguyên dư thừa do Plugin AI phân tích."
      />

      <PlaceholderCard
        icon={Bot}
        title="Không gian Trợ lý FinOps AI đang sẵn sàng tích hợp"
        description="Phân hệ thông minh dành cho vai trò FinOps đã được cấu hình sẵn sàng. Các đề xuất từ Qdrant/Ollama và hành động thu hồi 1 chạm sẽ được triển khai ở Ngày 3."
        targetPhase="Kế hoạch Ngày 3 (NV-16)"
        plannedScope={[
          'Đề xuất tối ưu chi phí Cloud & SaaS từ AI',
          'Phát hiện tài nguyên nhàn rỗi hoặc cấp phát dư',
          'Hỏi đáp trợ lý FinOps dựa trên dữ liệu RAG',
          'Kích hoạt quy trình thu hồi tài nguyên 1 chạm',
        ]}
      />
    </div>
  );
}
