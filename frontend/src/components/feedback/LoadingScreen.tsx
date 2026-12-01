// SPDX-License-Identifier: Apache-2.0
import { Loader2, ShieldCheck } from 'lucide-react';

interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({ message = 'Đang tải hệ thống...' }: LoadingScreenProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4">
      <div className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h1 className="text-base font-semibold text-[var(--color-text)]">
          IT Asset &amp; FinOps DX-OS
        </h1>
        <div className="mt-4 flex items-center justify-center gap-2 text-sm text-[var(--color-text-secondary)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--color-primary)]" />
          <span>{message}</span>
        </div>
      </div>
    </div>
  );
}
