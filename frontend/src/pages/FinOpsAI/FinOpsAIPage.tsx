// SPDX-License-Identifier: Apache-2.0
import { MessageSquare, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FinOpsRecommendationItem } from '../../api/types';
import { PageHeader } from '../../components/common/PageHeader';
import { InvoiceBillingTab } from '../../components/finops/InvoiceBillingTab';
import { FinOpsChatbot } from './FinOpsChatbot';
import { FinOpsDashboard } from './FinOpsDashboard';

export function FinOpsAIPage() {
  const [selectedRec, setSelectedRec] = useState<FinOpsRecommendationItem | null>(null);
  const [contextDismissedId, setContextDismissedId] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'invoices'>('overview');

  const activeContextRec =
    selectedRec && selectedRec.id !== contextDismissedId ? selectedRec : null;

  const recLabel = activeContextRec
    ? `${activeContextRec.asset_tag || activeContextRec.asset_name || activeContextRec.id} (${activeContextRec.recommendation_type})`
    : null;

  useEffect(() => {
    if (!isChatOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsChatOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isChatOpen]);

  const handleAskAssistant = (item: FinOpsRecommendationItem) => {
    setSelectedRec(item);
    setContextDismissedId(null);
    setIsChatOpen(true);
  };

  return (
    <div className="space-y-6 pb-16">
      <PageHeader
        spaceTag="[I] FINOPS INTELLIGENCE"
        title="FinOps AI Center"
        description="Trung tâm quản lý FinOps AI: giám sát trạng thái plugin, phân tích lãng phí, thu hồi có kiểm soát và hỏi đáp với FinOps Assistant."
      />

      <div role="tablist" aria-label="Chức năng FinOps" className="flex gap-1 border-b border-[var(--color-border)]">
        {(
          [
            ['overview', 'Tổng quan & Đề xuất'],
            ['invoices', 'Hóa đơn & Bảng kê FinOps'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`finops-tab-${key}`}
            aria-selected={activeTab === key}
            aria-controls={`finops-panel-${key}`}
            onClick={() => setActiveTab(key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
              activeTab === key
                ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                : 'border-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' ? (
        <div role="tabpanel" id="finops-panel-overview" aria-labelledby="finops-tab-overview">
          <FinOpsDashboard
            onSelectRecommendation={(item) => {
              setSelectedRec(item);
              if (item && item.id !== contextDismissedId) {
                setContextDismissedId(null);
              }
            }}
            onAskAssistant={handleAskAssistant}
          />
        </div>
      ) : (
        <div role="tabpanel" id="finops-panel-invoices" aria-labelledby="finops-tab-invoices">
          <InvoiceBillingTab />
        </div>
      )}

      {isChatOpen && (
        <div
          id="finops-assistant-section"
          role="dialog"
          aria-label="FinOps Assistant"
          className="fixed bottom-22 right-6 z-50 max-h-[78vh] w-[min(430px,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
        >
          <button
            type="button"
            onClick={() => setIsChatOpen(false)}
            aria-label="Đóng cửa sổ FinOps Assistant"
            className="absolute right-3 top-3 z-10 rounded-lg p-1.5 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]"
          >
            <X className="h-4 w-4" />
          </button>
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
      )}

      <button
        type="button"
        onClick={() => setIsChatOpen((prev) => !prev)}
        aria-label={isChatOpen ? 'Thu gọn FinOps Assistant' : 'Mở FinOps Assistant'}
        aria-expanded={isChatOpen}
        className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 rounded-full bg-[var(--color-primary)] px-4 py-3 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-[1.03] hover:bg-[var(--color-primary-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2"
      >
        {isChatOpen ? <X className="h-5 w-5" /> : <MessageSquare className="h-5 w-5" />}
        <span className="hidden sm:inline">FinOps Assistant</span>
      </button>
    </div>
  );
}
