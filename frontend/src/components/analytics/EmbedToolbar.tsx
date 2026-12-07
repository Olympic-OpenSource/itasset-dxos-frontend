// SPDX-License-Identifier: Apache-2.0
import { Clock, ExternalLink, Maximize2, Minimize2, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AnalyticsEmbedSource } from '../../services/analyticsService';

export interface EmbedToolbarProps {
  source: AnalyticsEmbedSource | null;
  expiresInSeconds: number | null;
  tokenIssuedAt: number | null;
  isRefreshing: boolean;
  isFullscreen: boolean;
  openUrl?: string;
  onRefresh: () => void;
  onToggleFullscreen: () => void;
  onAutoRenew?: () => void;
}

const DEFAULT_RENEW_LEAD_SECONDS = 60;

function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function getSourceBadgeLabel(source: AnalyticsEmbedSource | null): string {
  switch (source) {
    case 'mock':
      return 'Chế độ Mock Contract';
    case 'env':
      return 'URL tĩnh (.env)';
    case 'legacy-backend':
      return 'JWT Endpoint (v1.0)';
    case 'backend':
    default:
      return 'JWT Signed Embed';
  }
}

function computeRemainingSeconds(expiresInSeconds: number, tokenIssuedAt: number): number {
  const elapsedSeconds = Math.floor((Date.now() - tokenIssuedAt) / 1000);
  return Math.max(0, expiresInSeconds - elapsedSeconds);
}

interface TokenCountdownBadgeProps {
  expiresInSeconds: number;
  tokenIssuedAt: number;
  isRefreshing: boolean;
  onAutoRenew?: () => void;
}

function TokenCountdownBadge({
  expiresInSeconds,
  tokenIssuedAt,
  isRefreshing,
  onAutoRenew,
}: TokenCountdownBadgeProps) {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    computeRemainingSeconds(expiresInSeconds, tokenIssuedAt),
  );
  const renewedTokenRef = useRef<number | null>(null);

  useEffect(() => {
    const leadSeconds = Math.min(
      DEFAULT_RENEW_LEAD_SECONDS,
      Math.max(5, Math.floor(expiresInSeconds / 3)),
    );

    const timerId = window.setInterval(() => {
      const nextRemaining = computeRemainingSeconds(expiresInSeconds, tokenIssuedAt);
      setRemainingSeconds(nextRemaining);

      if (
        onAutoRenew &&
        !isRefreshing &&
        nextRemaining <= leadSeconds &&
        renewedTokenRef.current !== tokenIssuedAt
      ) {
        renewedTokenRef.current = tokenIssuedAt;
        onAutoRenew();
      }
    }, 1000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [expiresInSeconds, tokenIssuedAt, isRefreshing, onAutoRenew]);

  return (
    <span
      className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--color-text-secondary)]"
      aria-label="Bộ đếm gia hạn token"
    >
      <Clock className="h-3.5 w-3.5 text-[var(--color-primary)]" />
      <span>Tự gia hạn token sau {formatCountdown(remainingSeconds)}</span>
    </span>
  );
}

export function EmbedToolbar({
  source,
  expiresInSeconds,
  tokenIssuedAt,
  isRefreshing,
  isFullscreen,
  openUrl,
  onRefresh,
  onToggleFullscreen,
  onAutoRenew,
}: EmbedToolbarProps) {
  const hasTokenCountdown = expiresInSeconds !== null && tokenIssuedAt !== null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-lg border-b border-[var(--color-border)] bg-[var(--color-surface-muted)] px-3.5 py-2.5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-secondary)]">
        <span className="inline-flex items-center rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 font-medium text-[var(--color-text)]">
          {getSourceBadgeLabel(source)}
        </span>

        {hasTokenCountdown ? (
          <TokenCountdownBadge
            key={`${tokenIssuedAt}-${expiresInSeconds}`}
            expiresInSeconds={expiresInSeconds}
            tokenIssuedAt={tokenIssuedAt}
            isRefreshing={isRefreshing}
            onAutoRenew={onAutoRenew}
          />
        ) : (
          <span className="text-[11px] text-[var(--color-text-muted)]">
            Không giới hạn thời gian phiên
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-bg)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-[var(--color-primary)]' : ''}`}
          />
          <span>Làm mới dữ liệu</span>
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-pressed={isFullscreen}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-bg)]"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="h-3.5 w-3.5" />
              <span>Thoát toàn màn hình</span>
            </>
          ) : (
            <>
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Mở toàn màn hình</span>
            </>
          )}
        </button>

        {openUrl && (
          <a
            href={openUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Tab mới</span>
          </a>
        )}
      </div>
    </div>
  );
}
