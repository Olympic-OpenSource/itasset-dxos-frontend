// SPDX-License-Identifier: Apache-2.0
import { CheckCircle2, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../auth/useAuth';
import { envConfig } from '../../config/env';

const HPDI_SPACES = [
  {
    code: 'H',
    label: 'Cổng Cá nhân',
    subtitle: 'Self-service tài sản & yêu cầu cấp phát',
  },
  {
    code: 'P',
    label: 'Quy trình & Nhân sự',
    subtitle: 'Phê duyệt, luồng công việc & nhân sự',
  },
  {
    code: 'D',
    label: 'Phân tích Chi phí',
    subtitle: 'FinOps Analytics & báo cáo Cloud/SaaS',
  },
  {
    code: 'I',
    label: 'Trợ lý FinOps AI',
    subtitle: 'FinOps Intelligence & tối ưu chi phí',
  },
] as const;

export function LoginPage() {
  const { login } = useAuth();

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4 py-12">
      <div className="grid w-full max-w-4xl gap-8 lg:grid-cols-2">
        {/* Cột trái: Branding & giới thiệu hệ thống */}
        <div className="flex flex-col justify-center">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[var(--color-primary-soft)]">
              <ShieldCheck className="h-6 w-6 text-[var(--color-primary)]" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-[var(--color-text)]">
                IT Asset &amp; FinOps DX-OS
              </h1>
              <p className="text-xs text-[var(--color-text-muted)]">
                OLP PMNM 2026 · Kiến trúc H-P-D-I
              </p>
            </div>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
            Nền tảng quản trị tài sản CNTT và tối ưu chi phí Cloud/SaaS cho doanh nghiệp, xây dựng
            theo kiến trúc phân lớp H-P-D-I.
          </p>

          <div className="mt-6 space-y-2.5">
            {HPDI_SPACES.map((space) => (
              <div
                key={space.code}
                className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs"
              >
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[var(--color-primary-soft)] text-xs font-bold text-[var(--color-primary)]">
                  {space.code}
                </span>
                <div>
                  <p className="text-sm font-semibold text-[var(--color-text)]">{space.label}</p>
                  <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">{space.subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Cột phải: Card đăng nhập */}
        <div className="flex flex-col justify-center">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 shadow-xs">
            <h2 className="text-base font-semibold text-[var(--color-text)]">Đăng nhập</h2>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
              Truy cập hệ thống bằng tài khoản tổ chức qua Keycloak SSO.
            </p>

            <div className="mt-6 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-[var(--color-text)]">
                <Lock className="h-4 w-4 text-[var(--color-primary)]" />
                <span>Xác thực tập trung Keycloak SSO</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                Hệ thống sử dụng chuẩn OpenID Connect (PKCE S256) qua máy chủ định danh của tổ
                chức.
              </p>
              <div className="mt-3 space-y-1.5 border-t border-[var(--color-border)] pt-3">
                <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--color-success)]" />
                  <span className="font-mono">Realm: {envConfig.keycloakRealm}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--color-success)]" />
                  <span className="font-mono">Client: {envConfig.keycloakClientId}</span>
                </div>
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

            <p className="mt-4 text-center text-xs text-[var(--color-text-muted)]">
              Liên hệ IT Admin nếu gặp sự cố đăng nhập.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
