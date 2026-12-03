// SPDX-License-Identifier: Apache-2.0
import { useState } from 'react';
import type { FinOpsRecommendationItem } from '../../api/types';
import { PageHeader } from '../../components/common/PageHeader';
import { FinOpsChatbot } from './FinOpsChatbot';
import { FinOpsDashboard } from './FinOpsDashboard';

export function FinOpsAIPage() {
  const [selectedRec, setSelectedRec] = useState<FinOpsRecommendationItem | null>(null);
  const [contextDismissedId, setContextDismissedId] = useState<string | null>(null);

  const activeContextRec =
    selectedRec && selectedRec.id !== contextDismissedId ? selectedRec : null;

  const recLabel = activeContextRec
    ? `${activeContextRec.asset_tag || activeContextRec.asset_name || activeContextRec.id} (${activeContextRec.recommendation_type})`
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        spaceTag="[I] FINOPS INTELLIGENCE"
        title="Trợ lý FinOps AI"
        description="Giám sát trạng thái Plugin AI, phân tích chi phí với FinOps Assistant và thực thi thu hồi 1 chạm."
      />

      <FinOpsDashboard
        onSelectRecommendation={(item) => {
          setSelectedRec(item);
          if (item && item.id !== contextDismissedId) {
            setContextDismissedId(null);
          }
        }}
      />
      <FinOpsChatbot
        dashboardView="finops-ai"
        selectedRecommendationId={activeContextRec?.id ?? null}
        selectedRecommendationLabel={recLabel}
        onClearContext={() => {
          if (selectedRec) {
            setContextDismissedId(selectedRec.id);
          }
        }}
      />
    </div>
  );
}
