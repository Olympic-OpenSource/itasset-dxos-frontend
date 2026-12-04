// SPDX-License-Identifier: Apache-2.0
import type { FinOpsRecommendationItem } from '../../api/types';

export const SUGGESTED_FINOPS_QUESTIONS: readonly string[] = [
  'Tóm tắt chi phí IT tháng này.',
  'Vì sao chi phí IT tăng?',
  'Tài sản nào đang có dấu hiệu không được sử dụng?',
  'Tôi có thể tiết kiệm chi phí ở đâu?',
  'Tạo báo cáo tình hình tài sản IT.',
  'Giải thích các chỉ số trên dashboard.',
];

export type RecommendationCategoryKey = 'IDLE' | 'ORPHANED' | 'SAAS' | 'OTHER';
export type PriorityLevel = 'HIGH' | 'MEDIUM';

export interface FinOpsOverviewMetrics {
  totalCount: number;
  openCount: number;
  executedCount: number;
  estimatedSavingsUsd: number;
  realizedSavingsUsd: number;
  optimizableCurrentCostUsd: number;
  idleCount: number;
  offboardedCount: number;
  saasCount: number;
}

export function getCategoryKey(recType: string): RecommendationCategoryKey {
  const upper = recType.toUpperCase();
  if (upper.includes('IDLE') || upper.includes('RIGHTSIZE')) return 'IDLE';
  if (upper.includes('ORPHAN')) return 'ORPHANED';
  if (upper.includes('SAAS')) return 'SAAS';
  return 'OTHER';
}

export function formatTypeLabel(recType: string): string {
  const cat = getCategoryKey(recType);
  if (cat === 'IDLE') return 'Máy chủ nhàn rỗi (Idle)';
  if (cat === 'SAAS') return 'Bản quyền SaaS chưa dùng';
  if (cat === 'ORPHANED') return 'Tài sản vô chủ / Offboarded';
  return recType;
}

export function getPriorityLevel(item: FinOpsRecommendationItem): PriorityLevel {
  const upper = item.recommendation_type.toUpperCase();
  const score = typeof item.confidence_score === 'number' ? item.confidence_score : 0;
  if (upper.includes('ORPHAN') || score >= 0.9) {
    return 'HIGH';
  }
  return 'MEDIUM';
}

export function getPriorityBadge(item: FinOpsRecommendationItem): {
  level: PriorityLevel;
  label: string;
  className: string;
} {
  const level = getPriorityLevel(item);
  if (level === 'HIGH') {
    return {
      level,
      label: 'Ưu tiên cao',
      className: 'border-red-200 bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
    };
  }
  return {
    level,
    label: 'Trung bình',
    className: 'border-amber-200 bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
  };
}

export function extractPolicyCitation(rationale: string): string | null {
  const match = rationale.match(/\|\s*Policy:\s*([^\]\n]+)/i);
  if (match && match[1]) {
    const cleaned = match[1].trim();
    return cleaned || null;
  }
  return null;
}

export function getSuggestedActionText(recType: string): string {
  const upper = recType.toUpperCase();
  if (upper.includes('TERMINATE')) {
    return 'Kiểm tra tài nguyên và xác nhận không còn sử dụng trước khi thu hồi/chấm dứt máy ảo qua quy trình xác nhận.';
  }
  if (upper.includes('RIGHTSIZE')) {
    return 'Kiểm tra mức tải thực tế và cân nhắc giảm cấu hình hoặc thu hồi nếu không còn nhu cầu.';
  }
  if (upper.includes('ORPHAN')) {
    return 'Xác nhận nhân sự đã nghỉ việc/vô chủ, bàn giao hoặc thu hồi tài sản theo quy chế kiểm soát truy cập.';
  }
  if (upper.includes('SAAS')) {
    return 'Kiểm tra lịch sử đăng nhập bản quyền SaaS và thu hồi seat không hoạt động.';
  }
  return 'Kiểm tra tài nguyên liên quan và thực hiện thu hồi có xác nhận nếu đủ điều kiện.';
}

export function computeFinOpsOverview(
  items: readonly FinOpsRecommendationItem[],
  backendTotalOpenSavingsUsd: number,
): FinOpsOverviewMetrics {
  let openCount = 0;
  let executedCount = 0;
  let realizedSavingsUsd = 0;
  let optimizableCurrentCostUsd = 0;
  let idleCount = 0;
  let offboardedCount = 0;
  let saasCount = 0;

  for (const item of items) {
    const statusUpper = item.status.toUpperCase();
    const savings = Number(item.estimated_monthly_savings) || 0;
    const currentCost = Number(item.current_monthly_cost) || 0;

    if (statusUpper === 'OPEN') {
      openCount += 1;
      optimizableCurrentCostUsd += currentCost;
    } else if (statusUpper === 'EXECUTED') {
      executedCount += 1;
      realizedSavingsUsd += savings;
    }

    const cat = getCategoryKey(item.recommendation_type);
    if (cat === 'IDLE') idleCount += 1;
    else if (cat === 'ORPHANED') offboardedCount += 1;
    else if (cat === 'SAAS') saasCount += 1;
  }

  return {
    totalCount: items.length,
    openCount,
    executedCount,
    estimatedSavingsUsd: backendTotalOpenSavingsUsd,
    realizedSavingsUsd: Number(realizedSavingsUsd.toFixed(2)),
    optimizableCurrentCostUsd: Number(optimizableCurrentCostUsd.toFixed(2)),
    idleCount,
    offboardedCount,
    saasCount,
  };
}
