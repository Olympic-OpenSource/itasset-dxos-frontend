// SPDX-License-Identifier: Apache-2.0
import { BarChart3 } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { PlaceholderCard } from '../../components/common/PlaceholderCard';

export function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        spaceTag="[D] FINOPS ANALYTICS"
        title="Phân tích Chi phí"
        description="Theo dõi tổng quan chi phí Cloud, SaaS và hiệu suất sử dụng tài sản CNTT toàn doanh nghiệp."
      />

      <PlaceholderCard
        icon={BarChart3}
        title="Không gian Phân tích Chi phí đang sẵn sàng tích hợp"
        description="Route và phân quyền cho vai trò FinOps đã hoàn thiện. Biểu đồ tương tác và bảng điều khiển BI Metabase sẽ được nhúng và kết nối dữ liệu ở Ngày 3."
        targetPhase="Kế hoạch Ngày 3 (NV-15)"
        plannedScope={[
          'Dashboard chi phí Cloud & SaaS theo phòng ban',
          'Tích hợp nhúng báo cáo BI từ Metabase',
          'Phát hiện xu hướng tăng chi phí bất thường',
          'Báo cáo tỷ lệ sử dụng bản quyền phần mềm',
        ]}
      />
    </div>
  );
}
