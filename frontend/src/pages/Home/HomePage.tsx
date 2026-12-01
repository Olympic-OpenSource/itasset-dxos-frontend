// SPDX-License-Identifier: Apache-2.0
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/common/PageHeader';
import { NAVIGATION_ITEMS } from '../../config/navigation';

export function HomePage() {
  const spaces = NAVIGATION_ITEMS.filter((item) => item.code !== 'HOME');

  return (
    <div className="space-y-6">
      <PageHeader
        spaceTag="TRANG CHỦ HỆ THỐNG"
        title="IT Asset & FinOps DX-OS"
        description="Nền tảng quản trị tài sản CNTT và tối ưu chi phí Cloud/SaaS theo kiến trúc H-P-D-I."
      />

      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
          Các phân hệ H-P-D-I ({spaces.length})
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {spaces.map((space) => (
            <Link
              key={space.id}
              to={space.path}
              className="group flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]/30"
            >
              <div>
                <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-[var(--color-text)]">
                  [{space.code}] {space.subtitle}
                </span>
                <h3 className="mt-2 text-base font-semibold text-[var(--color-text)]">
                  {space.label}
                </h3>
              </div>
              <ArrowRight className="h-5 w-5 text-[var(--color-text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--color-primary)]" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

