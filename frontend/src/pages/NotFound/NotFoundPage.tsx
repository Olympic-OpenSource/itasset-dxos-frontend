// SPDX-License-Identifier: Apache-2.0
import { ArrowLeft, FileQuestion } from 'lucide-react';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--color-surface-muted)] text-[var(--color-text-secondary)]">
          <FileQuestion className="h-6 w-6" />
        </div>
        <p className="mt-4 text-xs font-bold uppercase tracking-widest text-[var(--color-text-muted)]">
          HTTP 404
        </p>
        <h1 className="mt-1.5 text-xl font-semibold text-[var(--color-text)]">
          Không tìm thấy trang
        </h1>
        <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
          Đường dẫn bạn truy cập không tồn tại hoặc đã được thay đổi.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay về Trang chủ
        </Link>
      </div>
    </div>
  );
}
