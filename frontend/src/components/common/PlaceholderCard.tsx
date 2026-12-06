// SPDX-License-Identifier: Apache-2.0
import type { LucideIcon } from 'lucide-react';

interface PlaceholderCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  plannedScope: readonly string[];
  targetPhase: string;
}

export function PlaceholderCard({
  icon: Icon,
  title,
  description,
  plannedScope,
  targetPhase,
}: PlaceholderCardProps) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-xs">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
          <Icon className="h-6 w-6" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-semibold text-[var(--color-text)]">{title}</h2>
            <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface-muted)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-text-secondary)]">
              {targetPhase}
            </span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
            {description}
          </p>

          <div className="mt-4 border-t border-[var(--color-border)] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Phạm vi chức năng dự kiến
            </p>
            <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
              {plannedScope.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-primary)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
