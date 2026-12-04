// SPDX-License-Identifier: Apache-2.0
import {
  BarChart3,
  Bot,
  ClipboardCheck,
  Laptop,
  Lock,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../auth/useAuth';
import { envConfig } from '../../config/env';

const WORKSPACE_HIGHLIGHTS = [
  {
    code: 'H',
    title: 'Cổng Cá nhân (Self-Service)',
    description: 'Theo dõi tài sản đang nắm giữ, gửi yêu cầu cấp phát Sandbox / SaaS.',
    icon: Laptop,
  },
  {
    code: 'P',
    title: 'Quy trình & Kiểm toán',
    description: 'Phê duyệt yêu cầu, thu hồi khi offboard và đối soát Audit Ledger.',
    icon: ClipboardCheck,
  },
  {
    code: 'D',
    title: 'Phân tích Chi phí (Analytics)',
    description: 'Theo dõi chi phí Cloud/SaaS đa tiền tệ, Shadow IT và Metabase BI.',
    icon: BarChart3,
  },
  {
    code: 'I',
    title: 'FinOps AI Center',
    description: 'Phát hiện lãng phí, thu hồi 1 chạm có kiểm soát và hỏi đáp FinOps Assistant.',
    icon: Bot,
  },
] as const;

export function LoginPage() {
  const { login } = useAuth();

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[var(--color-bg)] text-[var(--color-text)]">
      {/* Top brand bar matching AppShell */}
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-primary)] text-white shadow-xs">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-[var(--color-text)]">
                ITAsset DX-OS
              </p>
              <p className="text-xs text-[var(--color-text-muted)]">
                Asset &amp; FinOps Portal
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-[var(--color-success-soft)] px-3 py-1 text-xs font-medium text-[var(--color-success)]">
            <Lock className="h-3.5 w-3.5" />
            Keycloak OIDC • PKCE
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-6 py-10">
        <div className="grid w-full gap-8 lg:grid-cols-12 lg:items-center">
          {/* Left: H-P-D-I Portal Overview */}
          <section className="space-y-6 lg:col-span-7">
            <div>
              <span className="inline-block rounded-md bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-xs font-semibold tracking-wide text-[var(--color-primary)]">
                KHÔNG GIAN H-P-D-I
              </span>
              <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--color-text)] sm:text-3xl">
                IT Asset &amp; FinOps DX-OS
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                Nền tảng quản trị vòng đời tài sản CNTT, kiểm soát ngân sách Cloud/SaaS và tối ưu chi phí doanh nghiệp.
              </p>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              {WORKSPACE_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.code}
                    className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-mono text-[11px] font-semibold text-[var(--color-primary)]">
                          [{item.code}]
                        </span>
                        <h2 className="truncate text-sm font-semibold text-[var(--color-text)]">
                          {item.title}
                        </h2>
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right: SSO Login Card */}
          <section className="lg:col-span-5">
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-7 shadow-xs">
              <span className="inline-block rounded-md bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-xs font-semibold tracking-wide text-[var(--color-primary)]">
                ĐĂNG NHẬP HỆ THỐNG
              </span>
              <h2 className="mt-2 text-xl font-semibold text-[var(--color-text)]">
                Chào mừng trở lại
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                Đăng nhập bằng tài khoản tổ chức để truy cập không gian làm việc theo vai trò (Staff, Lead, FinOps, IT Admin).
              </p>

              <button
                type="button"
                onClick={() => void login()}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[var(--color-primary-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2"
              >
                <LogIn className="h-4 w-4" />
                Đăng nhập qua Keycloak SSO
              </button>

              <div className="mt-6 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text)]">
                  <Lock className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                  <span>Xác thực tập trung OpenID Connect</span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-text-secondary)]">
                  Phiên đăng nhập được bảo vệ bằng chuẩn PKCE S256 qua máy chủ định danh của tổ chức.
                </p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-[var(--color-border)] pt-2.5 font-mono text-[11px] text-[var(--color-text-muted)]">
                  <span>Realm: {envConfig.keycloakRealm || 'itasset-core'}</span>
                  <span>Client: {envConfig.keycloakClientId || 'frontend-web'}</span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-3 text-center text-xs text-[var(--color-text-muted)]">
        ITAsset &amp; FinOps DX-OS • Open-Source Enterprise Portal
      </footer>
    </div>
  );
}
