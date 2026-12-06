// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from 'react';

interface PageHeaderProps {
  spaceTag?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

export function PageHeader({ spaceTag, title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 border-b border-[var(--color-border)] pb-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        {spaceTag && (
          <span className="inline-block rounded-md bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-xs font-semibold tracking-wide text-[var(--color-primary)]">
            {spaceTag}
          </span>
        )}
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--color-text)]">
          {title}
        </h1>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{description}</p>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
