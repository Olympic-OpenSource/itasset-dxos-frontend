// SPDX-License-Identifier: Apache-2.0
import { FileSpreadsheet, MessageSquare, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FinOpsRecommendationItem } from '../../api/types';
import { PageHeader } from '../../components/common/PageHeader';
import { InvoiceBillingTab } from '../../components/finops/InvoiceBillingTab';
import { FinOpsChatbot } from './FinOpsChatbot';
import { FinOpsDashboard } from './FinOpsDashboard';

type FinOpsTab = 'ai' | 'invoice';

export function FinOpsAIPage() {
  const [activeTab, setActiveTab] = useState<FinOpsTab>('ai');
  const [selectedRec, setSelectedRec] = useState<FinOpsRecommendationItem | null>(null);
  const [contextDismissedId, setContextDismissedId] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);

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
        description="Trung tâm quản lý FinOps AI: giám sát trạng thái plugin, phân tích lãng phí, thu hồi có kiểm soát, đối soát hóa đơn QĐ 1450 và hỏi đáp với FinOps Assistant."
      />

      {/* Tab Navigation */}
      <div
        role="tablist"
        aria-label="Chuyển đổi chức năng FinOps"
        className="flex flex-wrap gap-2 border-b border-[var(--color-border)] pb-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'ai'}
          onClick={() => setActiveTab('ai')}
          className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'ai'
              ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white shadow-xs'
              : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          <Sparkles className="h-4 w-4" />
          Tối ưu &amp; Trợ lý FinOps AI
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'invoice'}
          onClick={() => setActiveTab('invoice')}
          className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'invoice'
              ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-white shadow-xs'
              : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          <FileSpreadsheet className="h-4 w-4" />
          Hóa đơn &amp; Bảng kê FinOps (QĐ 1450)
        </button>
      </div>

      {activeTab === 'ai' ? (
        <FinOpsDashboard
          onSelectRecommendation={(item) => {
            setSelectedRec(item);
            if (item && item.id !== contextDismissedId) {
              setContextDismissedId(null);
            }
          }}
          onAskAssistant={handleAskAssistant}
        />
      ) : (
        <InvoiceBillingTab />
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
