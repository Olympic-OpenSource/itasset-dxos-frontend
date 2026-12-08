// SPDX-License-Identifier: Apache-2.0
import { AlertCircle, Clock, KeyRound, Laptop, Loader2, RefreshCw, Search, Server } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createResourceRequest, fetchMyAssets, fetchSandboxQuote } from '../../api/selfService';
import type { ApiError, AssetItem, SandboxQuote } from '../../api/types';
import { hasAnyRole } from '../../auth/permissions';
import { useAuth } from '../../auth/useAuth';
import { presentTtl, readSandboxShape } from './ttl';

function formatSpecs(specs: AssetItem['specs']): string {
  if (!specs) {
    return 'Không có thông số';
  }
  if (typeof specs === 'string') {
    return specs;
  }
  const parts: string[] = [];
  const cpuVal = typeof specs.cpu === 'number' ? specs.cpu : typeof specs.vcpu === 'number' ? specs.vcpu : null;
  if (cpuVal !== null) parts.push(`${cpuVal} vCPU`);
  if (typeof specs.memory_mb === 'number') {
    parts.push(`${specs.memory_mb} MB RAM`);
  } else if (typeof specs.memory_gb === 'number') {
    parts.push(`${specs.memory_gb} GB RAM`);
  }
  if (typeof specs.instance_type === 'string') parts.push(specs.instance_type);
  if (typeof specs.provider === 'string') parts.push(specs.provider.toUpperCase());
  if (typeof specs.region === 'string') parts.push(specs.region);
  if (typeof specs.package_name === 'string') parts.push(specs.package_name);
  if (typeof specs.plan === 'string') parts.push(specs.plan);
  return parts.length > 0 ? parts.join(' • ') : JSON.stringify(specs);
}

function formatDate(value?: string | null): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString('vi-VN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStatusBadgeStyle(status: string): { label: string; className: string } {
  const normalized = status.toUpperCase();
  switch (normalized) {
    case 'ACTIVE':
    case 'IN_USE':
    case 'PROVISIONED':
      return {
        label:
          normalized === 'ACTIVE'
            ? 'Đang hoạt động'
            : normalized === 'IN_USE'
              ? 'Đang sử dụng'
              : 'Đã cấp phát (Provisioned)',
        className: 'bg-[var(--color-success-soft)] text-[var(--color-success)] border-emerald-200',
      };
    case 'AVAILABLE':
      return {
        label: 'Sẵn sàng',
        className: 'bg-blue-50 text-blue-700 border-blue-200',
      };
    case 'EXPIRING_SOON':
      return {
        label: 'Sắp hết hạn',
        className: 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-amber-200',
      };
    case 'EXPIRED':
      return {
        label: 'Đã hết hạn',
        className: 'bg-slate-100 text-slate-600 border-slate-200',
      };
    case 'REVOKED':
    case 'ORPHANED':
      return {
        label: normalized === 'ORPHANED' ? 'Vô chủ (Orphaned)' : 'Đã thu hồi (Revoked)',
        className: 'bg-[var(--color-danger-soft)] text-[var(--color-danger)] border-red-200',
      };
    default:
      return {
        label: status,
        className: 'bg-slate-100 text-slate-700 border-slate-200',
      };
  }
}

function isSandboxType(assetType: string): boolean {
  const lower = assetType.toLowerCase();
  return lower.includes('sandbox') || lower.includes('container') || lower.includes('vm');
}

export function MyAssets({ onRenewCreated }: { onRenewCreated?: () => void } = {}) {
  const { roles } = useAuth();
  const canToggleMine = hasAnyRole(roles, ['Lead', 'IT_Admin', 'FinOps']);

  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [isMine, setIsMine] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'sandbox' | 'saas'>('ALL');
  const [renewAsset, setRenewAsset] = useState<AssetItem | null>(null);
  const [renewSuccess, setRenewSuccess] = useState<string | null>(null);

  const effectiveMine = canToggleMine && isMine;

  const triggerReload = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((prev) => prev + 1);
  }, []);

  const handleToggleMine = useCallback(
    (nextIsMine: boolean) => {
      if (nextIsMine === isMine) {
        return;
      }
      setIsLoading(true);
      setError(null);
      setIsMine(nextIsMine);
    },
    [isMine],
  );

  useEffect(() => {
    let cancelled = false;
    const mineOption = canToggleMine ? isMine : undefined;

    const run = async () => {
      try {
        const data =
          mineOption === undefined
            ? await fetchMyAssets()
            : await fetchMyAssets({ mine: mineOption });
        if (!cancelled) {
          setAssets(data);
          setError(null);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const apiErr = err as ApiError;
          setError({
            code: apiErr?.code ?? 'UNKNOWN',
            status: apiErr?.status ?? null,
            message: apiErr?.message ?? 'Không thể tải danh sách tài sản từ máy chủ.',
          });
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [canToggleMine, isMine, reloadTick]);

  const filteredAssets = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return assets.filter((asset) => {
      const matchesType =
        typeFilter === 'ALL' ||
        (typeFilter === 'sandbox' && isSandboxType(asset.asset_type)) ||
        (typeFilter === 'saas' && !isSandboxType(asset.asset_type));

      const matchesSearch =
        query.length === 0 ||
        asset.name.toLowerCase().includes(query) ||
        (asset.asset_tag ?? '').toLowerCase().includes(query) ||
        asset.asset_type.toLowerCase().includes(query) ||
        asset.status.toLowerCase().includes(query);

      return matchesType && matchesSearch;
    });
  }, [assets, searchTerm, typeFilter]);

  return (
    <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-xs">
      <div className="flex flex-col gap-4 border-b border-[var(--color-border)] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-[var(--color-text)]">
            Tài sản của tôi (My Assets)
          </h2>
          <p className="mt-0.5 text-sm text-[var(--color-text-secondary)]">
            Danh sách máy chủ Sandbox Container và bản quyền SaaS đang được cấp cho tài khoản của bạn.
          </p>
        </div>

        <button
          type="button"
          onClick={triggerReload}
          disabled={isLoading}
          className="inline-flex shrink-0 items-center gap-2 self-start whitespace-nowrap rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)] disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          Tải lại
        </button>
      </div>

      {/* Scope Toggle [Tất cả | Tài sản của tôi] for Lead / IT_Admin / FinOps */}
      {canToggleMine && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 px-3.5 py-2.5">
          <div
            role="group"
            aria-label="Phạm vi hiển thị tài sản"
            data-testid="mine-scope-toggle"
            className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5"
          >
            <button
              type="button"
              aria-pressed={!isMine}
              onClick={() => handleToggleMine(false)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                !isMine
                  ? 'bg-[var(--color-primary)] text-white shadow-xs'
                  : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              Tất cả
            </button>
            <button
              type="button"
              aria-pressed={isMine}
              onClick={() => handleToggleMine(true)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                isMine
                  ? 'bg-[var(--color-primary)] text-white shadow-xs'
                  : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              Tài sản của tôi
            </button>
          </div>

          <span
            data-testid="mine-scope-badge"
            className="inline-flex items-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs font-medium text-[var(--color-text-secondary)]"
          >
            {isMine
              ? `Đang xem: ${assets.length} tài sản cá nhân`
              : `Đang xem: ${assets.length} tài sản trong phạm vi quản lý`}
          </span>
        </div>
      )}

      {/* Search and Filter Controls */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo tên, mã tài sản hoặc trạng thái..."
            className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] py-2 pl-9 pr-3 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { value: 'ALL', label: 'Tất cả' },
              { value: 'sandbox', label: 'Sandbox / VM' },
              { value: 'saas', label: 'SaaS License' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setTypeFilter(tab.value)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                typeFilter === tab.value
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content States */}
      <div className="mt-5">
        {isLoading && (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-[var(--color-text-secondary)]">
            <RefreshCw className="h-4 w-4 animate-spin text-[var(--color-primary)]" />
            <span>Đang tải danh sách tài sản...</span>
          </div>
        )}

        {!isLoading && error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-[var(--color-danger-soft)] p-4 text-sm text-[var(--color-danger)]"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="flex-1">
                <p className="font-semibold">
                  Không thể tải danh sách tài sản {error.status ? `(HTTP ${error.status})` : ''}
                </p>
                <p className="mt-1 text-xs leading-relaxed">{error.message}</p>
                <button
                  type="button"
                  onClick={triggerReload}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium text-[var(--color-danger)] hover:bg-red-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Thử lại
                </button>
              </div>
            </div>
          </div>
        )}

        {!isLoading && !error && filteredAssets.length === 0 && (
          <div className="rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-surface-muted)]/50 px-6 py-10 text-center">
            <Laptop className="mx-auto h-8 w-8 text-[var(--color-text-muted)]" />
            {effectiveMine && assets.length === 0 ? (
              <>
                <p className="mt-2 text-sm font-medium text-[var(--color-text)]">
                  Bạn hiện chưa được gán trực tiếp tài sản cá nhân nào.
                </p>
                <button
                  type="button"
                  onClick={() => handleToggleMine(false)}
                  className="mt-3 inline-flex items-center rounded-lg border border-[var(--color-primary)] bg-[var(--color-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary-soft)]"
                >
                  Xem tất cả tài sản
                </button>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm font-medium text-[var(--color-text)]">
                  {assets.length === 0
                    ? 'Bạn chưa được cấp phát tài sản hoặc bản quyền SaaS nào'
                    : 'Không tìm thấy tài sản phù hợp với bộ lọc'}
                </p>
                <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                  Bạn có thể gửi yêu cầu cấp phát mới bằng nút &ldquo;Xin cấp tài nguyên&rdquo; ở góc trên bên phải.
                </p>
              </>
            )}
          </div>
        )}

        {!isLoading && !error && filteredAssets.length > 0 && (
          <div>
            <div className="mb-2 flex items-center justify-between text-xs text-[var(--color-text-muted)]">
              <span>Hiển thị {filteredAssets.length} tài sản</span>
              <span>Cuộn ngang để xem Loại &amp; Cấu hình; cuộn dọc trong khung</span>
            </div>
            <div
              data-testid="my-assets-scroll-container"
              className="max-h-[440px] overflow-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]"
            >
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead className="sticky top-0 z-20 bg-[var(--color-surface-muted)]">
                  <tr className="border-b border-[var(--color-border)] text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
                    <th className="sticky left-0 z-30 bg-[var(--color-surface-muted)] px-4 py-3">
                      Tài nguyên
                    </th>
                    <th className="whitespace-nowrap px-4 py-3">Loại</th>
                    <th className="min-w-[240px] px-4 py-3">Cấu hình</th>
                    <th className="whitespace-nowrap px-4 py-3">Ngày cấp</th>
                    <th className="whitespace-nowrap px-4 py-3">Hết hạn TTL</th>
                    <th className="sticky right-0 z-30 border-l border-[var(--color-border)] bg-[var(--color-surface-muted)] px-4 py-3 shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.08)]">
                      Trạng thái
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {filteredAssets.map((asset) => {
                    const statusInfo = getStatusBadgeStyle(asset.status);
                    const statusUpper = asset.status.toUpperCase();
                    const sandbox = isSandboxType(asset.asset_type);
                    const sandboxShape = sandbox ? readSandboxShape(asset.specs) : null;
                    const eligibleForRenewal =
                      Boolean(sandboxShape) &&
                      sandboxShape!.cpu <= 4 &&
                      sandboxShape!.memory_mb <= 4096 &&
                      statusUpper !== 'REVOKED' &&
                      statusUpper !== 'ORPHANED';
                    const expiresAt =
                      asset.ttl?.expires_at ??
                      (typeof asset.specs === 'object' && asset.specs !== null
                        ? asset.specs.expires_at
                        : undefined);
                    const formattedSpecs = formatSpecs(asset.specs);

                    return (
                      <tr key={asset.id} className="group hover:bg-[var(--color-surface-muted)]/40">
                        <td className="sticky left-0 z-10 max-w-[240px] bg-[var(--color-surface)] px-4 py-3.5 font-medium text-[var(--color-text)] group-hover:bg-[var(--color-surface-muted)]">
                          <div className="flex items-center gap-2">
                            {sandbox ? (
                              <Server className="h-4 w-4 shrink-0 text-[var(--color-primary)]" />
                            ) : (
                              <KeyRound className="h-4 w-4 shrink-0 text-[var(--color-warning)]" />
                            )}
                            <div className="min-w-0">
                              <p className="truncate" title={asset.name}>
                                {asset.name}
                              </p>
                              {asset.asset_tag && (
                                <p className="truncate font-mono text-[11px] text-[var(--color-text-muted)]">
                                  {asset.asset_tag}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[var(--color-text-secondary)]">
                          {asset.asset_type}
                        </td>
                        <td
                          className="max-w-[320px] truncate px-4 py-3.5 font-mono text-xs text-[var(--color-text-secondary)]"
                          title={formattedSpecs}
                        >
                          {formattedSpecs}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[var(--color-text-secondary)]">
                          {formatDate(asset.created_at)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[var(--color-text-secondary)]">
                          <TtlCell
                            expiresAt={typeof expiresAt === 'string' ? expiresAt : undefined}
                            canRenew={eligibleForRenewal}
                            onRenew={() => {
                              setRenewSuccess(null);
                              setRenewAsset(asset);
                            }}
                          />
                        </td>
                        <td className="sticky right-0 z-10 whitespace-nowrap border-l border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3.5 shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.08)] group-hover:bg-[var(--color-surface-muted)]">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${statusInfo.className}`}
                          >
                            {statusInfo.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
      {renewSuccess && (
        <div
          role="status"
          className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-[var(--color-success-soft)] px-4 py-2.5 text-xs font-medium text-[var(--color-success)]"
        >
          <span>{renewSuccess}</span>
          <button
            type="button"
            onClick={() => setRenewSuccess(null)}
            className="underline hover:opacity-80"
          >
            Đóng
          </button>
        </div>
      )}
      {renewAsset && (
        <RenewDialog
          asset={renewAsset}
          onClose={() => setRenewAsset(null)}
          onCreated={() => {
            const name = renewAsset.name;
            setRenewAsset(null);
            setRenewSuccess(`Đã gửi yêu cầu gia hạn cho "${name}". Theo dõi trạng thái tại Lịch sử yêu cầu.`);
            onRenewCreated?.();
          }}
        />
      )}
    </section>
  );
}

function TtlCell({
  expiresAt,
  canRenew,
  onRenew,
}: {
  expiresAt?: string;
  canRenew: boolean;
  onRenew: () => void;
}) {
  const ttl = presentTtl(expiresAt);
  const tone =
    ttl.state === 'EXPIRED'
      ? 'text-[var(--color-danger)]'
      : ttl.state === 'EXPIRING'
        ? 'text-[var(--color-warning)]'
        : 'text-[var(--color-text-secondary)]';
  return (
    <div className="space-y-1">
      <span className={`inline-flex items-center gap-1 font-medium ${tone}`}>
        <Clock className="h-3.5 w-3.5" />
        {ttl.remainingLabel}
      </span>
      <p className="text-[11px] text-[var(--color-text-muted)]">{ttl.expiresLabel}</p>
      {ttl.badge && ttl.badge !== ttl.remainingLabel && (
        <span className={`inline-flex rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${tone}`}>
          {ttl.badge}
        </span>
      )}
      {canRenew && (
        <button
          type="button"
          onClick={onRenew}
          className="block text-[11px] font-semibold text-[var(--color-primary)] hover:underline"
        >
          Xin gia hạn
        </button>
      )}
    </div>
  );
}

function RenewDialog({
  asset,
  onClose,
  onCreated,
}: {
  asset: AssetItem;
  onClose: () => void;
  onCreated: () => void;
}) {
  const shape = readSandboxShape(asset.specs);
  const [ttlDays, setTtlDays] = useState('7');
  const [reason, setReason] = useState('Xin gia hạn sandbox đang sử dụng');
  const [quote, setQuote] = useState<SandboxQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cpu = shape?.cpu;
  const memoryMb = shape?.memory_mb;

  useEffect(() => {
    if (cpu == null || memoryMb == null) return;
    const parsed = Number(ttlDays);
    if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 14) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void fetchSandboxQuote({ cpu, memory_mb: memoryMb, ttl_days: parsed })
        .then((next) => {
          if (!cancelled) {
            setQuote(next);
            setQuoteError(null);
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) {
            setQuote(null);
            setQuoteError((err as ApiError)?.message ?? 'Không tải được báo giá.');
          }
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cpu, memoryMb, ttlDays]);

  const submit = async () => {
    if (!shape || !quote?.available || !quote.within_budget) return;
    setSubmitting(true);
    setError(null);
    try {
      await createResourceRequest({
        asset_type: 'sandbox',
        asset_name: asset.name,
        spec: shape,
        ttl_days: Number(ttlDays),
        reason: reason.trim(),
        renewal: true,
        source_asset_id: asset.id,
      });
      onCreated();
    } catch (err: unknown) {
      setError((err as ApiError)?.message ?? 'Không tạo được yêu cầu gia hạn.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Xin gia hạn tài sản"
        className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-lg"
      >
        <h3 className="text-base font-semibold text-[var(--color-text)]">Xin gia hạn</h3>
        <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
          Tạo yêu cầu mới, giữ cấu hình hiện tại. Hạn dùng chỉ đổi sau khi được duyệt.
        </p>
        <dl className="mt-3 space-y-1 text-xs text-[var(--color-text)]">
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--color-text-muted)]">Tài sản</dt>
            <dd className="font-medium">{asset.name}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--color-text-muted)]">Cấu hình</dt>
            <dd>
              {shape ? `${shape.cpu} vCPU · ${shape.memory_mb} MB` : 'Không có cấu hình'}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--color-text-muted)]">Chi phí dự kiến</dt>
            <dd>
              {quote?.available
                ? `${quote.estimated_period_cost} ${quote.currency ?? 'USD'}`
                : quoteError
                  ? 'Không khả dụng'
                  : 'Đang tính...'}
            </dd>
          </div>
        </dl>
        <label className="mt-3 block text-xs font-medium text-[var(--color-text)]" htmlFor="renew-ttl">
          Thời hạn gia hạn (ngày)
        </label>
        <input
          id="renew-ttl"
          type="number"
          min="1"
          max="14"
          value={ttlDays}
          onChange={(e) => setTtlDays(e.target.value)}
          className="mt-1 w-full rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm"
        />
        <label className="mt-3 block text-xs font-medium text-[var(--color-text)]" htmlFor="renew-reason">
          Lý do
        </label>
        <textarea
          id="renew-reason"
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="mt-1 w-full rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm"
        />
        {quoteError && <p className="mt-2 text-xs text-[var(--color-danger)]">{quoteError}</p>}
        {quote?.available && !quote.within_budget && (
          <p className="mt-2 text-xs font-medium text-[var(--color-danger)]">
            Chi phí gia hạn vượt ngân sách phòng ban.
          </p>
        )}
        {error && <p className="mt-2 text-xs text-[var(--color-danger)]">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={submitting || !quote?.available || !quote.within_budget || reason.trim().length < 5}
            onClick={() => void submit()}
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-primary)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Tạo yêu cầu gia hạn
          </button>
        </div>
      </div>
    </div>
  );
}
