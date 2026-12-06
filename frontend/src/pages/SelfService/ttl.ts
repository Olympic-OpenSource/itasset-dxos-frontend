// SPDX-License-Identifier: Apache-2.0

export type TtlVisualState = 'NONE' | 'ACTIVE' | 'EXPIRING' | 'EXPIRED';

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

export interface TtlPresentation {
  state: TtlVisualState;
  remainingLabel: string;
  expiresLabel: string;
  badge: string | null;
}

function formatLocal(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString('vi-VN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function presentTtl(expiresAt: string | null | undefined, now = new Date()): TtlPresentation {
  if (!expiresAt) {
    return {
      state: 'NONE',
      remainingLabel: 'Chưa có hạn dùng',
      expiresLabel: '—',
      badge: null,
    };
  }
  const expiry = new Date(expiresAt);
  if (Number.isNaN(expiry.getTime())) {
    return {
      state: 'NONE',
      remainingLabel: 'Chưa có hạn dùng',
      expiresLabel: expiresAt,
      badge: null,
    };
  }
  const remainingMs = expiry.getTime() - now.getTime();
  const expiresLabel = formatLocal(expiresAt);
  if (remainingMs <= 0) {
    return {
      state: 'EXPIRED',
      remainingLabel: 'Đã hết hạn',
      expiresLabel,
      badge: 'Đã hết hạn',
    };
  }
  const hours = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));
  const days = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
  const remainingLabel = hours < 48 ? `Còn ${hours} giờ` : `Còn ${days} ngày`;
  if (remainingMs < TWO_DAYS_MS) {
    return {
      state: 'EXPIRING',
      remainingLabel,
      expiresLabel,
      badge: 'Sắp hết hạn',
    };
  }
  return {
    state: 'ACTIVE',
    remainingLabel,
    expiresLabel,
    badge: null,
  };
}

export function readSandboxShape(specs: unknown): { cpu: number; memory_mb: number } | null {
  if (!specs || typeof specs !== 'object') {
    return null;
  }
  const record = specs as Record<string, unknown>;
  const cpu = typeof record.cpu === 'number' ? record.cpu : typeof record.vcpu === 'number' ? record.vcpu : null;
  let memoryMb: number | null = null;
  if (typeof record.memory_mb === 'number') {
    memoryMb = record.memory_mb;
  } else if (typeof record.memory_gb === 'number') {
    memoryMb = Math.round(record.memory_gb * 1024);
  }
  if (cpu === null || memoryMb === null || cpu <= 0 || memoryMb <= 0) {
    return null;
  }
  return { cpu, memory_mb: memoryMb };
}
