// SPDX-License-Identifier: Apache-2.0
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EmbedToolbar } from '../EmbedToolbar';

describe('EmbedToolbar (P1-07 UX controls & token auto-renew)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders refresh and fullscreen buttons with countdown and triggers auto-renew before expiry', () => {
    const now = Date.now();
    vi.setSystemTime(now);

    const onRefresh = vi.fn();
    const onToggleFullscreen = vi.fn();
    const onAutoRenew = vi.fn();

    render(
      <EmbedToolbar
        source="backend"
        expiresInSeconds={120}
        tokenIssuedAt={now}
        isRefreshing={false}
        isFullscreen={false}
        openUrl="http://localhost:3002"
        onRefresh={onRefresh}
        onToggleFullscreen={onToggleFullscreen}
        onAutoRenew={onAutoRenew}
      />,
    );

    expect(screen.getByText('JWT Signed Embed')).toBeInTheDocument();
    expect(screen.getByText('Tự gia hạn token sau 02:00')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Làm mới dữ liệu/i }));
    expect(onRefresh).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Mở toàn màn hình/i }));
    expect(onToggleFullscreen).toHaveBeenCalledTimes(1);

    // Advance 85s so remaining = 35s (below lead threshold 40s for a 120s token)
    act(() => {
      vi.advanceTimersByTime(85_000);
    });
    expect(onAutoRenew).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Tự gia hạn token sau 00:35')).toBeInTheDocument();

    // Must only trigger once per token cycle
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(onAutoRenew).toHaveBeenCalledTimes(1);
  });

  it('shows exit fullscreen label when fullscreen is active and unlimited note for static env URLs', () => {
    render(
      <EmbedToolbar
        source="env"
        expiresInSeconds={null}
        tokenIssuedAt={null}
        isRefreshing={false}
        isFullscreen={true}
        onRefresh={vi.fn()}
        onToggleFullscreen={vi.fn()}
      />,
    );

    expect(screen.getByText('URL tĩnh (.env)')).toBeInTheDocument();
    expect(screen.getByText('Không giới hạn thời gian phiên')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Thoát toàn màn hình/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});
