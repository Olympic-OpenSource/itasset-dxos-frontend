// SPDX-License-Identifier: Apache-2.0
import { Lock, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../auth/AuthProvider';
import { envConfig } from '../../config/env';

export function LoginPage() {
  const { login } = useAuth();

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--color-primary)] text-white">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[var(--color-text)]">
              IT Asset &amp; FinOps DX-OS
            </h1>
            <p className="text-xs text-[var(--color-text-muted)]">
              Cổng quản trị tài sản CNTT &amp; tối ưu chi phí doanh nghiệp
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--color-text)]">
            <Lock className="h-4 w-4 text-[var(--color-primary)]" />
            <span>Xác thực tập trung Keycloak SSO</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
            Hệ thống sử dụng chuẩn OpenID Connect (PKCE S256) qua máy chủ định danh của tổ chức.
          </p>
          <div className="mt-3 space-y-1 border-t border-[var(--color-border)] pt-2.5 font-mono text-[11px] text-[var(--color-text-muted)]">
            <p>Realm: {envConfig.keycloakRealm}</p>
            <p>Client: {envConfig.keycloakClientId}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void login()}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2"
        >
          <LogIn className="h-4 w-4" />
          Đăng nhập qua Keycloak SSO
        </button>
      </div>
    </div>
  );
}
