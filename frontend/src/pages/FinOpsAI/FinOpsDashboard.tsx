// SPDX-License-Identifier: Apache-2.0
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  Download,
  CheckCircle2,
  Filter,
  Loader2,
  Power,
  RefreshCw,
  ScanSearch,
  Search,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  executeFinOpsRecommendation,
  fetchFinOpsStatus,
  triggerFinOpsScan,
} from '../../api/finops';
import type {
  ApiError,
  FinOpsExecuteResponse,
  FinOpsRecommendationItem,
  FinOpsScanResponse,
} from '../../api/types';
import { hasAnyRole } from '../../auth/permissions';
import { useAuth } from '../../auth/useAuth';
import {
  computeFinOpsOverview,
  formatRationaleDisplay,
  formatTypeLabel,
  getCategoryKey,
  getPriorityBadge,
  getPriorityLevel,
  type PriorityLevel,
  type RecommendationCategoryKey,
} from './finopsHelpers';
import { RecommendationDetailPanel } from './RecommendationDetailPanel';
import { buildRecommendationsCsv, downloadTextFile, finopsExportFilename } from './recommendationsCsv';

type PluginConnectionState = 'LOADING' | 'ONLINE' | 'OFFLINE' | 'ERROR';
type StatusFilter = 'ALL' | 'OPEN' | 'EXECUTED';
type PriorityFilter = 'ALL' | PriorityLevel;
type TypeFilter = 'ALL' | RecommendationCategoryKey;

const POLL_INTERVAL_MS = 3000;

interface FinOpsDashboardProps {
  onSelectRecommendation?: (item: FinOpsRecommendationItem | null) => void;
  onAskAssistant?: (item: FinOpsRecommendationItem) => void;
}

export function FinOpsDashboard({
  onSelectRecommendation,
  onAskAssistant,
}: FinOpsDashboardProps = {}) {
  const { roles } = useAuth();
  const canExecute = hasAnyRole(roles, ['FinOps', 'IT_Admin']);

  const [pluginState, setPluginState] = useState<PluginConnectionState>('LOADING');
  const [totalSavingsUsd, setTotalSavingsUsd] = useState<number>(0);
  const [items, setItems] = useState<FinOpsRecommendationItem[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [lastScanAt, setLastScanAt] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<FinOpsScanResponse | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('ALL');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<FinOpsRecommendationItem | null>(null);
  const [executingId, setExecutingId] = useState<string | null>(null);
  const [executeError, setExecuteError] = useState<string | null>(null);
  const [executeSuccess, setExecuteSuccess] = useState<FinOpsExecuteResponse | null>(null);

  const mountedRef = useRef(true);
  const inFlightRef = useRef(false);

  const pollStatus = useCallback(async () => {
    if (inFlightRef.current) {
      return;
    }
    inFlightRef.current = true;
    try {
      const data = await fetchFinOpsStatus();
      if (!mountedRef.current) return;

      setStatusError(null);
      setPluginState(data.online ? 'ONLINE' : 'OFFLINE');
      setTotalSavingsUsd(Number(data.total_savings_usd) || 0);
      setItems(Array.isArray(data.items) ? data.items : []);
      setLastUpdated(new Date().toLocaleTimeString('vi-VN'));

      setSelectedId((prev) => {
        if (prev && data.items.some((i) => i.id === prev)) return prev;
        return data.items[0]?.id ?? null;
      });
    } catch (err: unknown) {
      if (!mountedRef.current) return;
      const apiErr = err as ApiError;
      setPluginState('ERROR');
      setStatusError(
        apiErr?.message ?? 'Không thể kiểm tra trạng thái Plugin FinOps AI từ Backend.',
      );
    } finally {
      inFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void pollStatus();

    const timer = window.setInterval(() => {
      void pollStatus();
    }, POLL_INTERVAL_MS);

    return () => {
      mountedRef.current = false;
      window.clearInterval(timer);
    };
  }, [pollStatus]);

  const handleTriggerScan = async () => {
    if (!canExecute || scanning) return;
    setScanning(true);
    setScanError(null);
    setScanResult(null);

    try {
      const res = await triggerFinOpsScan();
      if (!mountedRef.current) return;
      setScanResult(res);
      setLastScanAt(new Date().toLocaleTimeString('vi-VN'));
      await pollStatus();
    } catch (err: unknown) {
      if (!mountedRef.current) return;
      const apiErr = err as ApiError;
      setScanError(
        apiErr?.message ?? 'Không thể kích hoạt quét FinOps AI (Ollama/Qdrant có thể đang tải).',
      );
    } finally {
      if (mountedRef.current) {
        setScanning(false);
      }
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'ALL' && item.status.toUpperCase() !== statusFilter) {
        return false;
      }
      if (priorityFilter !== 'ALL' && getPriorityLevel(item) !== priorityFilter) {
        return false;
      }
      if (typeFilter !== 'ALL' && getCategoryKey(item.recommendation_type) !== typeFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          item.asset_tag ?? '',
          item.asset_name ?? '',
          item.asset_id ?? '',
          item.recommendation_type,
          item.rationale,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [items, statusFilter, priorityFilter, typeFilter, searchQuery]);

  const selectedItem =
    filteredItems.find((i) => i.id === selectedId) ??
    items.find((i) => i.id === selectedId) ??
    null;

  useEffect(() => {
    onSelectRecommendation?.(selectedItem);
  }, [selectedItem, onSelectRecommendation]);

  const handleConfirmExecute = async () => {
    if (!confirmTarget || !canExecute) return;
    setExecutingId(confirmTarget.id);
    setExecuteError(null);
    setExecuteSuccess(null);

    try {
      const res = await executeFinOpsRecommendation(confirmTarget.id);
      if (!mountedRef.current) return;

      setExecuteSuccess(res);
      setItems((prev) =>
        prev.map((item) =>
          item.id === confirmTarget.id ? { ...item, status: res.status || 'EXECUTED' } : item,
        ),
      );
      setTotalSavingsUsd((prev) =>
        Math.max(0, Number((prev - confirmTarget.estimated_monthly_savings).toFixed(2))),
      );
      setConfirmTarget(null);
    } catch (err: unknown) {
      if (!mountedRef.current) return;
      const apiErr = err as ApiError;
      setExecuteError(apiErr?.message ?? 'Không thể thực thi thu hồi tài nguyên.');
    } finally {
      if (mountedRef.current) {
        setExecutingId(null);
      }
    }
  };

  const overview = useMemo(
    () => computeFinOpsOverview(items, totalSavingsUsd),
    [items, totalSavingsUsd],
  );

  const hasActiveFilters =
    statusFilter !== 'ALL' ||
    priorityFilter !== 'ALL' ||
    typeFilter !== 'ALL' ||
    searchQuery.trim().length > 0;

  return (
    <div className="space-y-6">
      {/* 1. Plugin Status Banner */}
      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${
                pluginState === 'ONLINE'
                  ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                  : pluginState === 'ERROR'
                    ? 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                    : 'bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]'
              }`}
            >
              <Bot className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-[var(--color-text)]">
                  Trạng thái Plugin FinOps AI
                </h2>
                {pluginState === 'LOADING' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Đang kiểm tra...
                  </span>
                )}
                {pluginState === 'ONLINE' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-[var(--color-success-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-success)]">
                    <span className="h-2 w-2 rounded-full bg-[var(--color-success)]" />
                    ONLINE • Đang hoạt động
                  </span>
                )}
                {pluginState === 'OFFLINE' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    <Power className="h-3 w-3" />
                    OFFLINE • Chưa gắn Plugin
                  </span>
                )}
                {pluginState === 'ERROR' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-[var(--color-danger-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-danger)]">
                    <AlertCircle className="h-3 w-3" />
                    ERROR • Mất kết nối
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                Plugin: <code className="font-mono">plugin-finops-ai</code> • Kiểm tra mỗi 3s qua{' '}
                <code className="font-mono">/api/v1/finops/status</code>
                {lastUpdated ? ` • Đồng bộ: ${lastUpdated}` : ''}
                {lastScanAt ? ` • Quét gần nhất: ${lastScanAt}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canExecute && (
              <button
                type="button"
                disabled={scanning || pluginState !== 'ONLINE'}
                onClick={() => void handleTriggerScan()}
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[var(--color-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {scanning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ScanSearch className="h-3.5 w-3.5" />
                )}
                {scanning ? 'Đang quét AI...' : 'Quét ngay (Scan Now)'}
              </button>
            )}
            <button
              type="button"
              disabled={!filteredItems.some((item) => item.status.toUpperCase() === 'OPEN')}
              title={
                filteredItems.some((item) => item.status.toUpperCase() === 'OPEN')
                  ? 'Xuất danh sách khuyến nghị đang mở (OPEN) ra file CSV'
                  : 'Không có khuyến nghị OPEN nào để xuất CSV'
              }
              onClick={() => {
                const openItems = filteredItems.filter((item) => item.status.toUpperCase() === 'OPEN');
                downloadTextFile(finopsExportFilename(), buildRecommendationsCsv(openItems));
              }}
              className="inline-flex shrink-0 items-center gap-2 self-start whitespace-nowrap rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Xuất CSV
            </button>
            <button
              type="button"
              onClick={() => void pollStatus()}
              className="inline-flex shrink-0 items-center gap-2 self-start whitespace-nowrap rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Kiểm tra ngay
            </button>
          </div>
        </div>

        {pluginState === 'ERROR' && statusError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-[var(--color-danger-soft)] p-3 text-xs text-[var(--color-danger)]"
          >
            {statusError}
          </div>
        )}

        {pluginState === 'OFFLINE' && (
          <div className="mt-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-3.5 text-xs text-[var(--color-text-secondary)]">
            Plugin FinOps AI chưa kích hoạt (<code className="font-mono">docker compose --profile plugin-finops up -d</code>). Hệ thống Core vẫn hoạt động bình thường. (Bật/tắt plugin hiện quản lý qua Docker profile vì Backend chưa có API toggle trên UI.)
          </div>
        )}

        {scanError && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-[var(--color-danger-soft)] p-3 text-xs text-[var(--color-danger)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{scanError}</span>
          </div>
        )}

        {scanResult && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-[var(--color-success-soft)] p-3 text-xs text-[var(--color-success)]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Quét FinOps AI hoàn tất: phát hiện {scanResult.detected_total ?? 0} điểm lãng phí,
              tạo mới {scanResult.created_count ?? 0} đề xuất (bỏ qua trùng{' '}
              {scanResult.skipped_existing_open ?? 0}).
            </span>
          </div>
        )}
      </section>

      {/* 2. Overview & Savings Summary (Estimated vs Approved vs Realized) */}
      {pluginState === 'LOADING' ? (
        <section
          aria-label="Đang tải tổng quan FinOps AI"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-muted)] p-4"
            />
          ))}
        </section>
      ) : (
        <section
          aria-label="Tổng quan đề xuất và tiết kiệm FinOps"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
            <p className="text-xs font-medium text-[var(--color-text-muted)]">
              Tổng đề xuất AI ({overview.totalCount})
            </p>
            <p className="mt-1 text-2xl font-bold text-[var(--color-text)]">
              {overview.openCount} cần xem xét
            </p>
            <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
              Idle: {overview.idleCount} • Offboarded: {overview.offboardedCount} • SaaS:{' '}
              {overview.saasCount}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
            <p className="text-xs font-medium text-[var(--color-text-muted)]">
              Estimated Savings (OPEN)
            </p>
            <p className="mt-1 text-2xl font-bold text-[var(--color-success)]">
              ${overview.estimatedSavingsUsd.toFixed(2)}
            </p>
            <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
              Chi phí đang tối ưu: ${overview.optimizableCurrentCostUsd.toFixed(2)} USD/tháng
            </p>
          </div>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
            <p className="text-xs font-medium text-[var(--color-text-muted)]">Approved Savings</p>
            <p className="mt-1 text-2xl font-bold text-[var(--color-text)]">—</p>
            <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
              Backend chưa tách bước Approved riêng (dùng OPEN → EXECUTED)
            </p>
          </div>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
            <p className="text-xs font-medium text-[var(--color-text-muted)]">
              Realized Savings (EXECUTED)
            </p>
            <p className="mt-1 text-2xl font-bold text-[var(--color-primary)]">
              {overview.executedCount > 0 ? `$${overview.realizedSavingsUsd.toFixed(2)}` : '—'}
            </p>
            <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
              {overview.executedCount > 0
                ? `${overview.executedCount} tài sản đã xác nhận thu hồi`
                : 'Chưa có dữ liệu xác nhận'}
            </p>
          </div>
        </section>
      )}

      {/* Execution Feedback */}
      {executeError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-red-200 bg-[var(--color-danger-soft)] p-3 text-xs font-medium text-[var(--color-danger)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{executeError}</span>
        </div>
      )}

      {executeSuccess && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-[var(--color-success-soft)] p-4 text-xs text-[var(--color-success)]"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">
                Đã thực thi thu hồi thành công ({executeSuccess.status})
              </p>
              <p className="mt-1">
                Tài sản: <span className="font-mono">{executeSuccess.asset_id ?? '—'}</span> • Trạng thái:{' '}
                <span className="font-semibold">{executeSuccess.asset_status ?? 'REVOKED'}</span>
              </p>
              <p className="mt-0.5 break-all font-mono text-[11px]">
                Audit SHA-256: {executeSuccess.audit_hash}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3. Filtering & Search Toolbar */}
      <section
        aria-label="Bộ lọc đề xuất AI"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc theo trạng thái">
            {(
              [
                { key: 'ALL', label: `Tất cả (${items.length})` },
                { key: 'OPEN', label: `Cần xem xét (${overview.openCount})` },
                { key: 'EXECUTED', label: `Đã xử lý (${overview.executedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === tab.key
                    ? 'bg-[var(--color-primary)] text-white'
                    : 'bg-[var(--color-surface-muted)] text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm mã tài sản, lý do..."
                aria-label="Tìm kiếm đề xuất AI"
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
              />
            </div>

            <select
              aria-label="Lọc theo mức độ ưu tiên"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as PriorityFilter)}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs text-[var(--color-text)]"
            >
              <option value="ALL">Mọi mức ưu tiên</option>
              <option value="HIGH">Ưu tiên cao</option>
              <option value="MEDIUM">Trung bình</option>
            </select>

            <select
              aria-label="Lọc theo loại đề xuất"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs text-[var(--color-text)]"
            >
              <option value="ALL">Mọi loại đề xuất</option>
              <option value="IDLE">Máy chủ nhàn rỗi (Idle)</option>
              <option value="ORPHANED">Vô chủ / Offboarded</option>
              <option value="SAAS">Bản quyền SaaS</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('ALL');
                  setPriorityFilter('ALL');
                  setTypeFilter('ALL');
                  setSearchQuery('');
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
              >
                <Filter className="h-3 w-3" />
                Xóa lọc
              </button>
            )}
          </div>
        </div>
        <p className="mt-2 text-[11px] text-[var(--color-text-muted)]">
          Hiển thị {filteredItems.length} / {items.length} đề xuất (lọc cục bộ trên dữ liệu đã tải; Backend chưa hỗ trợ phân trang/lọc server-side).
        </p>
      </section>

      {/* 4. Main Split: Recommendations List + Structured Detail Panel */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs lg:col-span-7">
          <h3 className="border-b border-[var(--color-border)] pb-3 text-sm font-semibold text-[var(--color-text)]">
            Danh sách tài nguyên AI đề xuất tối ưu
          </h3>

          {filteredItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--color-text-muted)]">
              {items.length > 0
                ? 'Không có đề xuất nào khớp với bộ lọc hiện tại.'
                : pluginState === 'ONLINE'
                  ? 'Không có đề xuất lãng phí nào từ FinOps AI.'
                  : 'Chưa có dữ liệu đề xuất khi Plugin AI chưa Online.'}
            </div>
          ) : (
            <ul
              data-testid="recommendations-scroll-list"
              className="mt-3 max-h-[520px] divide-y divide-[var(--color-border)] overflow-y-auto pr-1"
            >
              {filteredItems.map((item) => {
                const isSelected = item.id === selectedId;
                const isOpen = item.status.toUpperCase() === 'OPEN';
                const priority = getPriorityBadge(item);
                const assetLabel = item.asset_tag || item.asset_name || item.asset_id || item.id;
                return (
                  <li
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`cursor-pointer rounded-lg p-3.5 transition-colors ${
                      isSelected
                        ? 'bg-[var(--color-primary-soft)]/60'
                        : 'hover:bg-[var(--color-surface-muted)]/50'
                    }`}
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[var(--color-text)]">
                            {formatTypeLabel(item.recommendation_type)}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--color-text-secondary)]">
                            {assetLabel}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                              isOpen
                                ? 'border-amber-200 bg-[var(--color-warning-soft)] text-[var(--color-warning)]'
                                : 'border-emerald-200 bg-[var(--color-success-soft)] text-[var(--color-success)]'
                            }`}
                          >
                            {item.status}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${priority.className}`}
                          >
                            {priority.label}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-[var(--color-text-secondary)]">
                          {formatRationaleDisplay(item.rationale)}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-[var(--color-success)]">
                          -${Number(item.estimated_monthly_savings).toFixed(2)}/tháng
                        </p>
                        {typeof item.confidence_score === 'number' && (
                          <p className="text-[11px] text-[var(--color-text-muted)]">
                            Độ tin cậy: {Math.round(item.confidence_score * 100)}%
                          </p>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <RecommendationDetailPanel
          item={selectedItem}
          canExecute={canExecute}
          executingId={executingId}
          onRequestReclaim={(target) => setConfirmTarget(target)}
          onAskAssistant={onAskAssistant}
        />
      </div>

      {/* Controlled Reclaim Confirmation Dialog */}
      {confirmTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reclaim-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-lg">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-danger-soft)] text-[var(--color-danger)]">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 id="reclaim-confirm-title" className="text-base font-semibold text-[var(--color-text)]">
                  Xác nhận thu hồi tài nguyên
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                  Hành động này sẽ gọi Backend để thu hồi tài sản{' '}
                  <strong className="font-mono text-[var(--color-text)]">
                    {confirmTarget.asset_tag ?? confirmTarget.asset_id ?? confirmTarget.id}
                  </strong>{' '}
                  (tiết kiệm ước tính{' '}
                  <strong>${Number(confirmTarget.estimated_monthly_savings).toFixed(2)}/tháng</strong>)
                  và ghi vào sổ cái SHA-256.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={executingId === confirmTarget.id}
                onClick={() => setConfirmTarget(null)}
                className="rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={executingId === confirmTarget.id}
                onClick={() => void handleConfirmExecute()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-danger)] px-4 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {executingId === confirmTarget.id && <Loader2 className="h-4 w-4 animate-spin" />}
                Xác nhận thu hồi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
