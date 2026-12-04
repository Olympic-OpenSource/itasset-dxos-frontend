// SPDX-License-Identifier: Apache-2.0
import type { AnalyticsAssetItem, AnalyticsUserItem, FinOpsStatusResponse } from '../../api/types';

export interface CurrencyTotal {
  currency: string;
  amount: number;
  assetCount: number;
}

export interface DepartmentCostRow {
  departmentKey: string;
  departmentName: string;
  currency: string;
  assetCount: number;
  cloudVmCount: number;
  saasCount: number;
  totalMonthlyCost: number;
}

export type OwnershipAnomalyLabel =
  | 'Orphaned (Offboarded owner)'
  | 'Orphaned'
  | 'Offboarded owner'
  | 'Unassigned (Available Pool)'
  | 'Unassigned (Shadow IT)';

export interface OwnershipAnomalyRow {
  id: string;
  assetTag: string;
  name: string;
  assetType: string;
  assetStatus: string;
  ownershipStatus: OwnershipAnomalyLabel;
  ownerUsername: string;
  departmentName: string;
  monthlyCost: number;
  currency: string;
}

export interface SavingsSummary {
  finopsOnline: boolean;
  projectedCount: number;
  projectedUsd: number;
  executedCount: number;
  actualUsd: number | null;
}

export interface ComputedAnalyticsSummary {
  totalTrackedAssets: number;
  currencyTotals: CurrencyTotal[];
  departmentCosts: DepartmentCostRow[];
  anomalies: OwnershipAnomalyRow[];
  anomalyTotalsByCurrency: CurrencyTotal[];
  savings: SavingsSummary;
}

function normalizeCurrency(raw?: string): string {
  const clean = (raw ?? 'USD').trim().toUpperCase();
  return clean || 'USD';
}

export function formatMoney(amount: number, currency: string): string {
  const cleanCurrency = normalizeCurrency(currency);
  const formatted = amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return cleanCurrency === 'USD' ? `$${formatted} USD` : `${formatted} ${cleanCurrency}`;
}

export function computeAnalyticsSummary(
  assets: readonly AnalyticsAssetItem[],
  users: readonly AnalyticsUserItem[],
  finops: FinOpsStatusResponse | null,
): ComputedAnalyticsSummary {
  const userById = new Map<string, AnalyticsUserItem>();
  const deptNameById = new Map<string, string>();

  for (const user of users) {
    userById.set(user.id, user);
    if (user.department_id && (user.department_name || user.department_code)) {
      deptNameById.set(user.department_id, user.department_name ?? user.department_code ?? '');
    }
  }

  const activeAssets = assets.filter(
    (asset) => !['REVOKED', 'EXPIRED'].includes((asset.status || '').toUpperCase()),
  );

  const currencyMap = new Map<string, CurrencyTotal>();
  const deptMap = new Map<string, DepartmentCostRow>();
  const anomalies: OwnershipAnomalyRow[] = [];
  const anomalyCurrencyMap = new Map<string, CurrencyTotal>();

  for (const asset of activeAssets) {
    const currency = normalizeCurrency(asset.currency);
    const cost = Number.isFinite(Number(asset.monthly_cost)) ? Number(asset.monthly_cost) : 0;

    const existingCurr = currencyMap.get(currency) ?? { currency, amount: 0, assetCount: 0 };
    existingCurr.amount += cost;
    existingCurr.assetCount += 1;
    currencyMap.set(currency, existingCurr);

    const deptId = asset.department_id ?? '';
    const deptName = deptId
      ? deptNameById.get(deptId) ?? `Phòng ban (${deptId.slice(0, 8)})`
      : 'Chưa phân bổ phòng ban';
    const deptCompositeKey = `${deptId || 'UNASSIGNED'}::${currency}`;
    const deptEntry = deptMap.get(deptCompositeKey) ?? {
      departmentKey: deptCompositeKey,
      departmentName: deptName,
      currency,
      assetCount: 0,
      cloudVmCount: 0,
      saasCount: 0,
      totalMonthlyCost: 0,
    };
    deptEntry.assetCount += 1;
    const typeUpper = (asset.asset_type || '').toUpperCase();
    if (typeUpper === 'CLOUD_VM') deptEntry.cloudVmCount += 1;
    else if (typeUpper === 'SAAS_LICENSE') deptEntry.saasCount += 1;
    deptEntry.totalMonthlyCost += cost;
    deptMap.set(deptCompositeKey, deptEntry);

    const statusUpper = (asset.status || '').toUpperCase();
    const owner = asset.assigned_to ? userById.get(asset.assigned_to) : undefined;
    const isOrphaned = statusUpper === 'ORPHANED';
    const isOffboarded = owner?.is_active === false;
    const isUnassigned = !asset.assigned_to;

    let ownershipStatus: OwnershipAnomalyLabel | null = null;
    if (isOrphaned && isOffboarded) {
      ownershipStatus = 'Orphaned (Offboarded owner)';
    } else if (isOrphaned) {
      ownershipStatus = 'Orphaned';
    } else if (isOffboarded) {
      ownershipStatus = 'Offboarded owner';
    } else if (isUnassigned && statusUpper === 'AVAILABLE') {
      ownershipStatus = 'Unassigned (Available Pool)';
    } else if (isUnassigned) {
      ownershipStatus = 'Unassigned (Shadow IT)';
    }

    if (ownershipStatus) {
      anomalies.push({
        id: asset.id,
        assetTag: asset.asset_tag ?? asset.id.slice(0, 8),
        name: asset.name,
        assetType: asset.asset_type,
        assetStatus: statusUpper || 'UNKNOWN',
        ownershipStatus,
        ownerUsername: owner?.username ?? 'Chưa gán owner',
        departmentName: deptName,
        monthlyCost: cost,
        currency,
      });

      const anomCurr = anomalyCurrencyMap.get(currency) ?? { currency, amount: 0, assetCount: 0 };
      anomCurr.amount += cost;
      anomCurr.assetCount += 1;
      anomalyCurrencyMap.set(currency, anomCurr);
    }
  }

  const currencyTotals = Array.from(currencyMap.values()).sort((a, b) => b.amount - a.amount);
  const departmentCosts = Array.from(deptMap.values()).sort(
    (a, b) => b.totalMonthlyCost - a.totalMonthlyCost || a.departmentName.localeCompare(b.departmentName),
  );
  anomalies.sort((a, b) => b.monthlyCost - a.monthlyCost);
  const anomalyTotalsByCurrency = Array.from(anomalyCurrencyMap.values()).sort(
    (a, b) => b.amount - a.amount,
  );

  let projectedCount = 0;
  let projectedUsd = 0;
  let executedCount = 0;
  let actualSum = 0;

  if (finops?.online && Array.isArray(finops.items)) {
    for (const rec of finops.items) {
      const recStatus = (rec.status || '').toUpperCase();
      const val = Number.isFinite(Number(rec.estimated_monthly_savings))
        ? Number(rec.estimated_monthly_savings)
        : 0;
      if (recStatus === 'OPEN') {
        projectedCount += 1;
        projectedUsd += val;
      } else if (recStatus === 'EXECUTED') {
        executedCount += 1;
        actualSum += val;
      }
    }
  }

  return {
    totalTrackedAssets: activeAssets.length,
    currencyTotals,
    departmentCosts,
    anomalies,
    anomalyTotalsByCurrency,
    savings: {
      finopsOnline: Boolean(finops?.online),
      projectedCount,
      projectedUsd,
      executedCount,
      actualUsd: executedCount > 0 ? actualSum : null,
    },
  };
}
