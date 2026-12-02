// SPDX-License-Identifier: Apache-2.0
import type { AppRole } from '../../types/auth';

const ROLE_STYLES: Record<AppRole, string> = {
  Staff: 'bg-slate-100 text-slate-700 border-slate-200',
  Lead: 'bg-blue-50 text-blue-700 border-blue-200',
  IT_Admin: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FinOps: 'bg-amber-50 text-amber-800 border-amber-200',
};

interface RoleBadgeProps {
  role: AppRole;
}

export function RoleBadge({ role }: RoleBadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${ROLE_STYLES[role]}`}
    >
      {role}
    </span>
  );
}
