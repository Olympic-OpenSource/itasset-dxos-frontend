// SPDX-License-Identifier: Apache-2.0
import type { FinOpsRecommendationItem } from '../../api/types';
import { extractPolicyCitation } from './finopsHelpers';

const MISSING_CITATION = 'Chưa có nguồn trích dẫn';

function csvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildRecommendationsCsv(items: readonly FinOpsRecommendationItem[]): string {
  const header = [
    'Mã tài sản',
    'Loại khuyến nghị',
    'Chi phí hiện tại',
    'Tiền tệ chi phí',
    'Tiền tiết kiệm dự kiến',
    'Tiền tệ tiết kiệm',
    'Chính sách trích dẫn',
  ];
  const lines = [header.join(',')];
  for (const item of items) {
    if (item.status.toUpperCase() !== 'OPEN') {
      continue;
    }
    const currency = 'USD';
    lines.push(
      [
        csvCell(item.asset_tag ?? ''),
        csvCell(item.recommendation_type ?? ''),
        csvCell(String(item.current_monthly_cost ?? '')),
        currency,
        csvCell(String(item.estimated_monthly_savings ?? '')),
        currency,
        csvCell(extractPolicyCitation(item.rationale) ?? MISSING_CITATION),
      ].join(','),
    );
  }
  return `\uFEFF${lines.join('\n')}\n`;
}

export function finopsExportFilename(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `finops-recommendations-${year}-${month}-${day}.csv`;
}

export function downloadTextFile(filename: string, contents: string, mime = 'text/csv;charset=utf-8'): void {
  const blob = new Blob([contents], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
