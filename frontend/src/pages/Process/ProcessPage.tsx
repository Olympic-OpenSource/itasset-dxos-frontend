// SPDX-License-Identifier: Apache-2.0
import { ClipboardCheck, ShieldCheck, Users } from 'lucide-react';
import { useState } from 'react';
import { hasAnyRole } from '../../auth/permissions';
import { useAuth } from '../../auth/useAuth';
import { PageHeader } from '../../components/common/PageHeader';
import { Approvals } from './Approvals';
import { AuditLedger } from './AuditLedger';
import { StaffOffboard } from './StaffOffboard';

type ProcessTab = 'approvals' | 'offboarding' | 'audit';

export function ProcessPage() {
  const { roles } = useAuth();
  const canViewOffboard = hasAnyRole(roles, ['IT_Admin']);
  const [activeTab, setActiveTab] = useState<ProcessTab>('approvals');

  const tabs: Array<{ id: ProcessTab; label: string; icon: typeof ClipboardCheck; visible: boolean }> = [
    { id: 'approvals', label: 'Trung tâm Phê duyệt', icon: ClipboardCheck, visible: true },
    { id: 'offboarding', label: 'Nhân sự & Offboarding', icon: Users, visible: canViewOffboard },
    { id: 'audit', label: 'Sổ cái SHA-256', icon: ShieldCheck, visible: true },
  ];

  const visibleTabs = tabs.filter((t) => t.visible);

  return (
    <div className="space-y-6">
      <PageHeader
        spaceTag="[P] PROCESS & PEOPLE"
        title="Quy trình & Nhân sự"
        description="Phê duyệt yêu cầu cấp phát, quản lý Offboarding (Kill-switch) và xác minh sổ cái kiểm toán SHA-256."
      />

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--color-border)] pb-3" role="tablist">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[var(--color-primary)] text-white'
                  : 'border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'approvals' && <Approvals />}
      {activeTab === 'offboarding' && canViewOffboard && <StaffOffboard />}
      {activeTab === 'audit' && <AuditLedger />}
    </div>
  );
}
