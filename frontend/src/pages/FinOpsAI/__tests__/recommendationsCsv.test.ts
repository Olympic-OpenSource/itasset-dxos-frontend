// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import type { FinOpsRecommendationItem } from '../../../api/types';
import { buildRecommendationsCsv } from '../recommendationsCsv';

function item(partial: Partial<FinOpsRecommendationItem>): FinOpsRecommendationItem {
  return {
    id: 'r1',
    asset_id: 'a1',
    asset_tag: 'VM-1',
    recommendation_type: 'IDLE',
    current_monthly_cost: 10,
    estimated_monthly_savings: 4,
    rationale: 'Idle',
    status: 'OPEN',
    ...partial,
  };
}

describe('FinOps CSV export', () => {
  it('writes a UTF-8 BOM header and skips closed recommendations', () => {
    const csv = buildRecommendationsCsv([
      item({ status: 'EXECUTED', asset_tag: 'CLOSED' }),
    ]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('Mã tài sản');
    expect(csv).toContain('Tiền tiết kiệm dự kiến');
    expect(csv).not.toContain('CLOSED');
  });

  it('escapes commas, quotes and newlines and keeps the stored savings', () => {
    const csv = buildRecommendationsCsv([
      item({
        asset_tag: 'VM, "east"',
        rationale: 'line\n[x | Policy: FINOPS-IDLE (policy.md)]',
        estimated_monthly_savings: 4.25,
        current_monthly_cost: 12.5,
      }),
    ]);
    expect(csv).toContain('"VM, ""east"""');
    expect(csv).toContain('FINOPS-IDLE (policy.md)');
    expect(csv).toContain('4.25');
    expect(csv).toContain('12.5');
  });

  it('uses the missing-citation label when the rationale has no policy', () => {
    const csv = buildRecommendationsCsv([item({ rationale: 'không có nguồn' })]);
    expect(csv).toContain('Chưa có nguồn trích dẫn');
  });
});
