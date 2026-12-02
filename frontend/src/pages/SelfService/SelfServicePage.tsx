// SPDX-License-Identifier: Apache-2.0
import { Laptop } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { PlaceholderCard } from '../../components/common/PlaceholderCard';

export function SelfServicePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        spaceTag="[H] SELF-SERVICE"
        title="Cổng Cá nhân"
        description="Nhân sự theo dõi tài sản CNTT đang được cấp phát và gửi yêu cầu cấp mới tài nguyên."
      />

      <PlaceholderCard
        icon={Laptop}
        title="Không gian Cổng Cá nhân đang sẵn sàng tích hợp"
        description="Khung điều hướng và bảo vệ phân quyền cho không gian [H] đã hoàn tất. Các biểu mẫu nghiệp vụ và danh sách tài sản sẽ được kết nối với Backend API trong giai đoạn tiếp theo."
        targetPhase="Kế hoạch Ngày 2 (NV-12)"
        plannedScope={[
          'Danh sách tài sản phần cứng & bản quyền đang nắm giữ',
          'Gửi yêu cầu cấp máy chủ, thiết bị hoặc tài khoản SaaS',
          'Theo dõi trạng thái phê duyệt yêu cầu cá nhân',
          'Xác nhận bàn giao và hoàn trả tài sản',
        ]}
      />
    </div>
  );
}
