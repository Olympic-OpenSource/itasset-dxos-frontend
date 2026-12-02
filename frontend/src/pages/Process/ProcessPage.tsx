// SPDX-License-Identifier: Apache-2.0
import { ClipboardCheck } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { PlaceholderCard } from '../../components/common/PlaceholderCard';

export function ProcessPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        spaceTag="[P] PROCESS & PEOPLE"
        title="Quy trình & Nhân sự"
        description="Phê duyệt yêu cầu cấp phát tài nguyên, quản lý vòng đời nhân sự và theo dõi sổ cái kiểm toán."
      />

      <PlaceholderCard
        icon={ClipboardCheck}
        title="Không gian Quy trình & Nhân sự đang sẵn sàng tích hợp"
        description="Phân hệ dành riêng cho vai trò Lead và IT_Admin đã được cấu hình phân quyền route và menu. Các luồng phê duyệt và đối soát sổ cái sẽ được triển khai ở Ngày 2."
        targetPhase="Kế hoạch Ngày 2 (NV-13 & NV-14)"
        plannedScope={[
          'Trung tâm phê duyệt yêu cầu (Approve / Reject)',
          'Quản lý nhân sự và quy trình Offboard thu hồi quyền',
          'Sổ cái kiểm toán tài sản (Audit Ledger)',
          'Xác minh tính toàn vẹn bằng mã băm SHA-256',
        ]}
      />
    </div>
  );
}
