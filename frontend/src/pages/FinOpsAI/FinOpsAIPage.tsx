// SPDX-License-Identifier: Apache-2.0
import { PageHeader } from '../../components/common/PageHeader';
import { FinOpsChatbot } from './FinOpsChatbot';
import { FinOpsDashboard } from './FinOpsDashboard';

export function FinOpsAIPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        spaceTag="[I] FINOPS INTELLIGENCE"
        title="Trợ lý FinOps AI"
        description="Giám sát trạng thái cắm nóng Plugin AI, hỏi đáp chi phí qua Groq LLM (Backend) và thực thi thu hồi 1 chạm."
      />

      <FinOpsDashboard />
      <FinOpsChatbot />
    </div>
  );
}
