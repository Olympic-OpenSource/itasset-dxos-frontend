// SPDX-License-Identifier: Apache-2.0
import {
  AlertCircle,
  BarChart3,
  Cpu,
  ExternalLink,
  Layers,
  Loader2,
  PiggyBank,
  RefreshCw,
  ShieldAlert,
  UserX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchAnalyticsAssets,
  fetchAnalyticsFinOpsRecommendations,
  fetchAnalyticsUsers,
} from '../../api/analytics';
import type {
  AnalyticsAssetItem,
  AnalyticsUserItem,
  ApiError,
  FinOpsStatusResponse,
} from '../../api/types';
import { EmbedToolbar } from '../../components/analytics/EmbedToolbar';
import { buildMockMetabasePreviewDoc } from '../../components/analytics/mockDashboardPreview';
import { PageHeader } from '../../components/common/PageHeader';
import { envConfig, sanitizeHttpUrl } from '../../config/env';
import {
  fetchEmbeddedAnalyticsUrl,
  type ResolvedAnalyticsEmbed,
} from '../../services/analyticsService';
import { computeAnalyticsSummary, formatMoney } from './analyticsMetrics';

function mapEmbedErrorMessage(error: unknown): ApiError {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    'status' in error &&
    'message' in error
  ) {
    return error as ApiError;
  }
  return {
    code: 'UNKNOWN',
    status: null,
    message: 'Không thể lấy URL nhúng Metabase BI từ Backend.',
  };
}

export function AnalyticsPage() {
  const [assets, setAssets] = useState<AnalyticsAssetItem[]>([]);
  const [users, setUsers] = useState<AnalyticsUserItem[]>([]);
  const [finops, setFinops] = useState<FinOpsStatusResponse | null>(null);
  const [kpiLoading, setKpiLoading] = useState(true);
  const [kpiError, setKpiError] = useState<ApiError | null>(null);
  const [partialNotice, setPartialNotice] = useState<string | null>(null);

  const [embedResolved, setEmbedResolved] = useState<ResolvedAnalyticsEmbed | null>(null);
  const [embedTokenIssuedAt, setEmbedTokenIssuedAt] = useState<number | null>(null);
  const [embedFetchLoading, setEmbedFetchLoading] = useState(true);
  const [embedFetchError, setEmbedFetchError] = useState<ApiError | null>(null);

  const configuredEmbedUrl = sanitizeHttpUrl(envConfig.metabaseDashboardUrl);
  const resolvedEmbedUrl = sanitizeHttpUrl(embedResolved?.iframeUrl ?? '');
  const safeMetabaseEmbedUrl = resolvedEmbedUrl || configuredEmbedUrl;
  const safeMetabaseOpenUrl = safeMetabaseEmbedUrl || sanitizeHttpUrl(envConfig.metabaseBaseUrl);
  const isMockIframePreview = embedResolved?.source === 'mock' && !configuredEmbedUrl;
  const mockPreviewSrcDoc = useMemo(
    () =>
      isMockIframePreview
        ? buildMockMetabasePreviewDoc(safeMetabaseEmbedUrl, embedResolved?.expiresInSeconds ?? null)
        : undefined,
    [isMockIframePreview, safeMetabaseEmbedUrl, embedResolved?.expiresInSeconds],
  );

  const [iframeLoading, setIframeLoading] = useState(Boolean(configuredEmbedUrl));
  const [iframeError, setIframeError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const embedContainerRef = useRef<HTMLDivElement | null>(null);

  const fetchDashboardData = useCallback(async () => {
    const [assetsRes, usersRes, finopsRes, embedRes] = await Promise.allSettled([
      fetchAnalyticsAssets(),
      fetchAnalyticsUsers(),
      fetchAnalyticsFinOpsRecommendations(),
      fetchEmbeddedAnalyticsUrl(),
    ]);

    const embedOutcome =
      embedRes.status === 'fulfilled'
        ? { ok: true as const, embed: embedRes.value }
        : { ok: false as const, error: mapEmbedErrorMessage(embedRes.reason) };

    if (assetsRes.status === 'rejected') {
      const apiErr = assetsRes.reason as ApiError;
      return {
        ok: false as const,
        error: {
          code: apiErr?.code ?? 'UNKNOWN',
          status: apiErr?.status ?? null,
          message: apiErr?.message ?? 'Không thể tải dữ liệu tài sản từ Backend.',
        },
        embedOutcome,
      };
    }

    const warnings: string[] = [];
    const loadedUsers = usersRes.status === 'fulfilled' ? usersRes.value : [];
    if (usersRes.status === 'rejected') {
      warnings.push('Không tải được danh bạ phòng ban/nhân sự (/users).');
    }
    const loadedFinops = finopsRes.status === 'fulfilled' ? finopsRes.value : null;
    if (finopsRes.status === 'rejected') {
      warnings.push('Chưa lấy được trạng thái khuyến nghị tiết kiệm (/finops/recommendations).');
    }

    return {
      ok: true as const,
      assets: assetsRes.value,
      users: loadedUsers,
      finops: loadedFinops,
      embedOutcome,
      notice: warnings.length > 0 ? warnings.join(' ') : null,
    };
  }, []);

  const applyEmbedOutcome = useCallback(
    (
      embedOutcome:
        | { ok: true; embed: ResolvedAnalyticsEmbed | null }
        | { ok: false; error: ApiError },
    ) => {
      setEmbedFetchLoading(false);
      if (!embedOutcome.ok) {
        setEmbedResolved(null);
        setEmbedTokenIssuedAt(null);
        setEmbedFetchError(embedOutcome.error);
        setIframeLoading(false);
        return;
      }

      setEmbedFetchError(null);
      if (embedOutcome.embed && sanitizeHttpUrl(embedOutcome.embed.iframeUrl)) {
        setEmbedResolved(embedOutcome.embed);
        setEmbedTokenIssuedAt(Date.now());
        setIframeError(false);
        setIframeLoading(true);
      } else {
        setEmbedResolved(null);
        setEmbedTokenIssuedAt(null);
        setIframeLoading(Boolean(configuredEmbedUrl));
      }
    },
    [configuredEmbedUrl],
  );

  useEffect(() => {
    let cancelled = false;
    void fetchDashboardData().then((result) => {
      if (cancelled) return;
      applyEmbedOutcome(result.embedOutcome);
      if (!result.ok) {
        setKpiError(result.error);
      } else {
        setKpiError(null);
        setAssets(result.assets);
        setUsers(result.users);
        setFinops(result.finops);
        setPartialNotice(result.notice);
      }
      setKpiLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchDashboardData, applyEmbedOutcome]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const container = embedContainerRef.current;
      setIsFullscreen(Boolean(container && document.fullscreenElement === container));
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const handleRefreshAll = async () => {
    setKpiLoading(true);
    setKpiError(null);
    setPartialNotice(null);
    setEmbedFetchLoading(true);
    setEmbedFetchError(null);
    if (safeMetabaseEmbedUrl) {
      setIframeError(false);
      setIframeLoading(true);
      setReloadKey((k) => k + 1);
    }

    const result = await fetchDashboardData();
    applyEmbedOutcome(result.embedOutcome);
    if (!result.ok) {
      setKpiError(result.error);
    } else {
      setAssets(result.assets);
      setUsers(result.users);
      setFinops(result.finops);
      setPartialNotice(result.notice);
    }
    setKpiLoading(false);
  };

  const handleRefreshMetabaseOnly = useCallback(async () => {
    setEmbedFetchLoading(true);
    setEmbedFetchError(null);
    setIframeError(false);
    setIframeLoading(true);
    setReloadKey((k) => k + 1);

    try {
      const nextEmbed = await fetchEmbeddedAnalyticsUrl();
      applyEmbedOutcome({ ok: true, embed: nextEmbed });
    } catch (error) {
      applyEmbedOutcome({ ok: false, error: mapEmbedErrorMessage(error) });
    }
  }, [applyEmbedOutcome]);

  const handleToggleFullscreen = useCallback(async () => {
    const container = embedContainerRef.current;
    if (!container) return;

    try {
      if (document.fullscreenElement === container) {
        if (typeof document.exitFullscreen === 'function') {
          await document.exitFullscreen();
        }
        setIsFullscreen(false);
      } else if (typeof container.requestFullscreen === 'function') {
        await container.requestFullscreen();
        setIsFullscreen(true);
      }
    } catch {
      setIsFullscreen(Boolean(document.fullscreenElement === container));
    }
  }, []);

  const summary = useMemo(
    () => computeAnalyticsSummary(assets, users, finops),
    [assets, users, finops],
  );

  const maxCostByCurrency = useMemo(() => {
    const map = new Map<string, number>();
    for (const dept of summary.departmentCosts) {
      const prev = map.get(dept.currency) ?? 0;
      if (dept.totalMonthlyCost > prev) {
        map.set(dept.currency, dept.totalMonthlyCost);
      }
    }
    return map;
  }, [summary.departmentCosts]);

  return (
    <div className="space-y-6">
      <PageHeader
        spaceTag="[D] FINOPS ANALYTICS"
        title="ITAsset & FinOps — Cost Analytics"
        description="Phân tích chi phí Cloud/SaaS theo phòng ban, tài nguyên nhàn rỗi (CPU < 5%), Shadow IT và tiết kiệm dự kiến/thực tế."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {safeMetabaseOpenUrl && (
              <a
                href={safeMetabaseOpenUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
              >
                <ExternalLink className="h-4 w-4" />
                Mở Metabase (Tab mới)
              </a>
            )}
            <button
              type="button"
              disabled={kpiLoading}
              onClick={() => void handleRefreshAll()}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${kpiLoading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
          </div>
        }
      />

      {/* Section 1: Real-data KPI & Breakdowns from Backend API */}
      <section aria-label="Tổng quan chỉ số chi phí thực tế" className="space-y-4">
        {kpiLoading && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-sm text-[var(--color-text-secondary)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--color-primary)]" />
            <span>Đang tải số liệu tài sản và chi phí từ Backend...</span>
          </div>
        )}

        {!kpiLoading && kpiError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-200 bg-[var(--color-danger-soft)] p-4 text-sm text-[var(--color-danger)]"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span>Chưa thể tải dữ liệu phân tích từ Backend: {kpiError.message}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleRefreshAll()}
              className="shrink-0 rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-medium text-[var(--color-danger)] hover:bg-red-50"
            >
              Thử lại
            </button>
          </div>
        )}

        {!kpiLoading && !kpiError && partialNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-[var(--color-warning-soft)] px-4 py-3 text-xs text-[var(--color-warning)]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{partialNotice}</span>
          </div>
        )}

        {!kpiLoading && !kpiError && (
          <>
            {summary.totalTrackedAssets === 0 ? (
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 text-center text-sm text-[var(--color-text-secondary)]">
                Chưa có tài sản Cloud/SaaS đang hoạt động trong hệ thống. Vui lòng chạy nạp dữ liệu mở
                (seed) để xem số liệu phân tích.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {/* KPI 1: System Cost */}
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-medium text-[var(--color-text-muted)]">
                    <span>Tổng chi phí Cloud/SaaS</span>
                    <Layers className="h-4 w-4 text-[var(--color-primary)]" />
                  </div>
                  <div className="mt-2 space-y-0.5">
                    {summary.currencyTotals.map((ct) => (
                      <p key={ct.currency} className="text-xl font-bold text-[var(--color-text)]">
                        {formatMoney(ct.amount, ct.currency)}
                      </p>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--color-text-secondary)]">
                    Trên {summary.totalTrackedAssets} tài sản đang theo dõi
                  </p>
                </div>

                {/* KPI 2: Idle CPU < 5% (Read from Metabase telemetry) */}
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-medium text-[var(--color-text-muted)]">
                    <span>Tài nguyên nhàn rỗi (CPU &lt; 5%)</span>
                    <Cpu className="h-4 w-4 text-[var(--color-warning)]" />
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[var(--color-text)]">
                    Truy vấn qua Metabase BI
                  </p>
                  <p className="mt-1.5 text-xs text-[var(--color-text-secondary)]">
                    Tính trung bình nhiều mẫu <code className="font-mono">telemetry_metrics</code>{' '}
                    bằng tài khoản <code className="font-mono">readonly_user</code>.
                  </p>
                </div>

                {/* KPI 3: Orphaned / Shadow IT / Offboarded */}
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-medium text-[var(--color-text-muted)]">
                    <span>Vô chủ / Shadow IT / Offboarded</span>
                    <UserX className="h-4 w-4 text-[var(--color-danger)]" />
                  </div>
                  <p className="mt-2 text-xl font-bold text-[var(--color-text)]">
                    {summary.anomalies.length} tài sản
                  </p>
                  <p className="mt-1.5 text-xs text-[var(--color-text-secondary)]">
                    {summary.anomalyTotalsByCurrency.length > 0
                      ? summary.anomalyTotalsByCurrency
                          .map((ct) => formatMoney(ct.amount, ct.currency))
                          .join(' • ')
                      : 'Không phát hiện chi phí vô chủ'}
                  </p>
                </div>

                {/* KPI 4: Projected vs Actual Savings */}
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs font-medium text-[var(--color-text-muted)]">
                    <span>Tiết kiệm Dự kiến / Thực tế</span>
                    <PiggyBank className="h-4 w-4 text-[var(--color-success)]" />
                  </div>
                  {summary.savings.finopsOnline ? (
                    <>
                      <p className="mt-2 text-sm font-semibold text-[var(--color-text)]">
                        Dự kiến: {formatMoney(summary.savings.projectedUsd, 'USD')} (
                        {summary.savings.projectedCount})
                      </p>
                      <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                        Thực tế:{' '}
                        {summary.savings.actualUsd !== null ? (
                          <span className="font-semibold text-[var(--color-success)]">
                            {formatMoney(summary.savings.actualUsd, 'USD')} (
                            {summary.savings.executedCount} đã thu hồi)
                          </span>
                        ) : (
                          <span>Chưa có dữ liệu tiết kiệm thực tế xác nhận</span>
                        )}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="mt-2 text-sm font-semibold text-[var(--color-text)]">
                        Chưa có dữ liệu từ Plugin FinOps
                      </p>
                      <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                        Xem bảng tổng hợp trực tiếp từ DB trên Metabase Chart 4.
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Breakdown tables for Department Cost & Shadow IT */}
            {summary.totalTrackedAssets > 0 && (
              <div className="grid gap-4 lg:grid-cols-2">
                {/* Chart 1 Live Summary: Cost by Department */}
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
                    <div>
                      <h2 className="text-sm font-semibold text-[var(--color-text)]">
                        Chi phí Cloud/SaaS theo phòng ban
                      </h2>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        Dữ liệu trực tiếp từ <code className="font-mono">/api/v1/assets</code> (không
                        cộng trùng, giữ nguyên đơn vị tiền tệ)
                      </p>
                    </div>
                    <BarChart3 className="h-4 w-4 shrink-0 text-[var(--color-primary)]" />
                  </div>

                  <div className="mt-4 space-y-3">
                    {summary.departmentCosts.map((dept) => {
                      const maxForCurrency = maxCostByCurrency.get(dept.currency) ?? 0;
                      const pct =
                        maxForCurrency > 0
                          ? Math.round((dept.totalMonthlyCost / maxForCurrency) * 100)
                          : 0;
                      return (
                        <div key={dept.departmentKey} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-[var(--color-text)]">
                              {dept.departmentName}
                            </span>
                            <span className="font-mono font-semibold text-[var(--color-text)]">
                              {formatMoney(dept.totalMonthlyCost, dept.currency)}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
                            <div
                              className="h-full rounded-full bg-[var(--color-primary)] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-[var(--color-text-muted)]">
                            {dept.assetCount} tài sản ({dept.cloudVmCount} Cloud VM, {dept.saasCount}{' '}
                            SaaS)
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Chart 3 Live Summary: Orphaned / Shadow IT / Offboarded */}
                <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
                    <div>
                      <h2 className="text-sm font-semibold text-[var(--color-text)]">
                        Tài sản vô chủ / Shadow IT / Offboarded
                      </h2>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        Đối soát trạng thái <code className="font-mono">ORPHANED</code>,{' '}
                        <code className="font-mono">is_active = false</code> và{' '}
                        <code className="font-mono">assigned_to IS NULL</code>
                      </p>
                    </div>
                    <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--color-danger)]" />
                  </div>

                  {summary.anomalies.length === 0 ? (
                    <p className="mt-4 text-sm text-[var(--color-text-secondary)]">
                      Không phát hiện tài sản vô chủ hoặc thuộc nhân sự đã Offboarded.
                    </p>
                  ) : (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)]">
                            <th className="py-2 pr-3 font-medium">Mã tài sản</th>
                            <th className="py-2 pr-3 font-medium">Phân loại</th>
                            <th className="py-2 pr-3 font-medium">Phòng ban</th>
                            <th className="py-2 text-right font-medium">Chi phí/tháng</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--color-border)]">
                          {summary.anomalies.slice(0, 8).map((item) => (
                            <tr key={item.id}>
                              <td className="py-2 pr-3 font-mono font-medium text-[var(--color-text)]">
                                <div>{item.assetTag}</div>
                                <div className="font-sans text-[11px] font-normal text-[var(--color-text-muted)]">
                                  {item.ownerUsername === 'Chưa gán owner'
                                    ? item.ownerUsername
                                    : `@${item.ownerUsername}`}
                                </div>
                              </td>
                              <td className="py-2 pr-3">
                                <span className="inline-block rounded-full bg-[var(--color-danger-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-danger)]">
                                  {item.ownershipStatus}
                                </span>
                              </td>
                              <td className="py-2 pr-3 text-[var(--color-text-secondary)]">
                                {item.departmentName}
                              </td>
                              <td className="py-2 text-right font-mono font-semibold text-[var(--color-text)]">
                                {formatMoney(item.monthlyCost, item.currency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {summary.anomalies.length > 8 && (
                        <p className="mt-2 text-[11px] text-[var(--color-text-muted)]">
                          Đang hiển thị 8 / {summary.anomalies.length} tài sản bất thường. Xem danh
                          sách đầy đủ trên Metabase Chart 3B.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Section 2: Metabase BI Dashboard Embed / Safe Fallback */}
      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-5 w-5 text-[var(--color-primary)]" />
            <div>
              <h2 className="text-base font-semibold text-[var(--color-text)]">
                Metabase BI — ITAsset &amp; FinOps — Cost Analytics
              </h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                Kết nối PostgreSQL bằng tài khoản chỉ đọc <code className="font-mono">readonly_user</code>
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-primary)]">
            4 Biểu đồ bắt buộc
          </span>
        </div>

        <div className="p-5">
          {embedFetchLoading && !safeMetabaseEmbedUrl && (
            <div
              role="status"
              aria-label="Đang tải bảng điều khiển Metabase"
              className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-[var(--color-text-secondary)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--color-primary)]" />
                  <span>Đang tải bảng điều khiển Metabase...</span>
                </div>
                <div className="h-6 w-36 animate-pulse rounded-md bg-[var(--color-surface-muted)]" />
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="h-72 animate-pulse rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]" />
                <div className="h-72 animate-pulse rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]" />
                <div className="h-72 animate-pulse rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]" />
                <div className="h-72 animate-pulse rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]" />
              </div>
            </div>
          )}

          {!embedFetchLoading && embedFetchError && !safeMetabaseEmbedUrl && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-[var(--color-danger-soft)] p-6 text-center text-sm text-[var(--color-danger)]"
            >
              <p className="font-semibold">
                {embedFetchError.status === 401
                  ? 'Phiên xác thực đã hết hạn (HTTP 401)'
                  : 'Không thể khởi tạo phiên nhúng Metabase BI'}
              </p>
              <p className="mt-1 text-xs">{embedFetchError.message}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleRefreshMetabaseOnly()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-[var(--color-danger)] hover:bg-red-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Thử kết nối lại
                </button>
                {safeMetabaseOpenUrl && (
                  <a
                    href={safeMetabaseOpenUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Mở Metabase trong tab mới
                  </a>
                )}
              </div>
            </div>
          )}

          {!embedFetchLoading && !embedFetchError && !safeMetabaseEmbedUrl && (
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-6 text-sm text-[var(--color-text-secondary)]">
              <p className="font-semibold text-[var(--color-text)]">
                Chưa bật nhúng iframe Metabase (Chế độ an toàn)
              </p>
              <p className="mt-1.5 text-xs leading-relaxed">
                Dịch vụ Metabase (<code className="font-mono">:3002</code>) hiện chưa chạy hoặc Backend
                chưa bật endpoint ký JWT (<code className="font-mono">/api/v1/analytics/embedded-url</code>).
                Để bảo đảm an toàn dữ liệu, giao diện không bật Public Dashboard trái phép và không lưu
                khóa bí mật ký token trên trình duyệt.
              </p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-xs">
                <li>
                  Nếu đang phát triển song song trước khi Backend sẵn sàng: bật{' '}
                  <code className="font-mono">VITE_ANALYTICS_EMBED_MOCK=true</code> trong{' '}
                  <code className="font-mono">frontend/.env</code>.
                </li>
                <li>
                  Nếu đã cấu hình URL nhúng ký từ server-side: thiết lập{' '}
                  <code className="font-mono">VITE_METABASE_DASHBOARD_URL</code> trong{' '}
                  <code className="font-mono">frontend/.env</code>.
                </li>
                <li>
                  Hoặc mở trực tiếp Dashboard{' '}
                  <strong>ITAsset &amp; FinOps — Cost Analytics</strong> trên Metabase bằng tài khoản
                  đã xác thực (câu SQL chuẩn nằm tại{' '}
                  <code className="font-mono">bi/metabase/queries.sql</code>).
                </li>
              </ul>
              {safeMetabaseOpenUrl && (
                <div className="mt-4">
                  <a
                    href={safeMetabaseOpenUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--color-primary-hover)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Mở Metabase trong tab riêng
                  </a>
                </div>
              )}
            </div>
          )}

          {safeMetabaseEmbedUrl && iframeError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-[var(--color-danger-soft)] p-6 text-center text-sm text-[var(--color-danger)]"
            >
              <p className="font-semibold">Không thể tải Metabase Dashboard</p>
              <p className="mt-1 text-xs">
                Dịch vụ Metabase hiện đang offline hoặc chặn nhúng iframe theo chính sách bảo mật.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleRefreshMetabaseOnly()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-[var(--color-danger)] hover:bg-red-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Thử kết nối lại
                </button>
                {safeMetabaseOpenUrl && (
                  <a
                    href={safeMetabaseOpenUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Mở Metabase trong tab mới
                  </a>
                )}
              </div>
            </div>
          )}

          {safeMetabaseEmbedUrl && !iframeError && (
            <div className="space-y-2">
              <div
                ref={embedContainerRef}
                data-testid="metabase-embed-container"
                className={`overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-xs ${
                  isFullscreen ? 'flex h-screen w-screen flex-col rounded-none border-0' : ''
                }`}
              >
                <EmbedToolbar
                  source={embedResolved?.source ?? (configuredEmbedUrl ? 'env' : null)}
                  expiresInSeconds={embedResolved?.expiresInSeconds ?? null}
                  tokenIssuedAt={embedTokenIssuedAt}
                  isRefreshing={embedFetchLoading || iframeLoading}
                  isFullscreen={isFullscreen}
                  openUrl={safeMetabaseOpenUrl}
                  onRefresh={() => void handleRefreshMetabaseOnly()}
                  onToggleFullscreen={() => void handleToggleFullscreen()}
                  onAutoRenew={() => void handleRefreshMetabaseOnly()}
                />

                <div
                  className={`relative w-full overflow-hidden bg-[var(--color-bg)] ${
                    isFullscreen ? 'flex-1' : 'min-h-[750px]'
                  }`}
                >
                  {iframeLoading && (
                    <div
                      role="status"
                      aria-label="Đang tải bảng điều khiển Metabase"
                      className="absolute inset-0 z-10 flex flex-col justify-between bg-[var(--color-surface)]/95 p-5"
                    >
                      <div className="flex items-center gap-2 text-sm font-medium text-[var(--color-text-secondary)]">
                        <Loader2 className="h-5 w-5 animate-spin text-[var(--color-primary)]" />
                        <span>Đang tải bảng điều khiển Metabase...</span>
                      </div>
                      <div className="my-4 grid flex-1 grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="animate-pulse rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)]" />
                        <div className="animate-pulse rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)]" />
                        <div className="animate-pulse rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)]" />
                        <div className="animate-pulse rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)]" />
                      </div>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        Đang nạp 4 biểu đồ FinOps: Chi phí tháng, Tỷ trọng phòng ban, Zombie VM, ORPHANED.
                      </p>
                    </div>
                  )}
                  <iframe
                    key={reloadKey}
                    src={isMockIframePreview ? undefined : safeMetabaseEmbedUrl}
                    srcDoc={mockPreviewSrcDoc}
                    title="ITAsset & FinOps — Cost Analytics"
                    allow="fullscreen"
                    className={`w-full border-0 ${
                      isFullscreen ? 'h-full min-h-[750px]' : 'h-[750px] min-h-[750px]'
                    }`}
                    onLoad={() => setIframeLoading(false)}
                    onError={() => {
                      setIframeLoading(false);
                      setIframeError(true);
                    }}
                  />
                </div>
              </div>
              <p className="text-xs text-[var(--color-text-muted)]">
                Nếu trình duyệt chặn nhúng iframe theo chính sách bảo mật (X-Frame-Options/CSP), hãy
                dùng nút <strong>Mở Metabase (Tab mới)</strong> ở góc trên.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
