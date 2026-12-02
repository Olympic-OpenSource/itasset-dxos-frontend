// SPDX-License-Identifier: Apache-2.0
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { envConfig } from '../../config/env';

interface AuthErrorScreenProps {
  message: string;
  onRetry: () => void;
}

export function AuthErrorScreen({ message, onRetry }: AuthErrorScreenProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4">
      <div className="w-full max-w-lg rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--color-danger-soft)] text-[var(--color-danger)]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold text-[var(--color-text)]">
              Không thể kết nối Keycloak SSO
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-text-secondary)]">
              {message}
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-4 text-xs text-[var(--color-text-secondary)]">
          <p className="font-medium text-[var(--color-text)]">Thông số kết nối hiện tại:</p>
          <ul className="mt-2 space-y-1 font-mono">
            <li>Keycloak URL: {envConfig.keycloakUrl || '(chưa cấu hình)'}</li>
            <li>Realm: {envConfig.keycloakRealm || '(chưa cấu hình)'}</li>
            <li>Client ID: {envConfig.keycloakClientId || '(chưa cấu hình)'}</li>
          </ul>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2"
          >
            <RefreshCw className="h-4 w-4" />
            Thử kết nối lại
          </button>
        </div>
      </div>
    </div>
  );
}
