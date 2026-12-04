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

  const handleAskAssistant = (item: FinOpsRecommendationItem) => {
    setSelectedRec(item);
    setContextDismissedId(null);
    const el = document.getElementById('finops-assistant-section');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        spaceTag="[I] FINOPS INTELLIGENCE"
        title="FinOps AI Center"
        description="Trung tâm quản lý FinOps AI: giám sát trạng thái plugin, phân tích lãng phí, thu hồi có kiểm soát và hỏi đáp với FinOps Assistant."
      />

      <FinOpsDashboard
        onSelectRecommendation={(item) => {
          setSelectedRec(item);
          if (item && item.id !== contextDismissedId) {
            setContextDismissedId(null);
          }
        }}
        onAskAssistant={handleAskAssistant}
      />

      <div id="finops-assistant-section">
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
    </div>
  );
}
