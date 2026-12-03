// SPDX-License-Identifier: Apache-2.0
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Loader2,
  Power,
  RefreshCw,
  ScanSearch,
  Shield,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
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

type PluginConnectionState = 'LOADING' | 'ONLINE' | 'OFFLINE' | 'ERROR';

const POLL_INTERVAL_MS = 3000;

function formatTypeLabel(recType: string): string {
  const upper = recType.toUpperCase();
  if (upper.includes('IDLE') || upper.includes('RIGHTSIZE')) {
    return 'Máy chủ nhàn rỗi (Idle)';
  }
  if (upper.includes('SAAS')) return 'Bản quyền SaaS chưa dùng';
  if (upper.includes('ORPHAN')) return 'Tài sản vô chủ / Offboarded';
  return recType;
}

function getPriorityBadge(item: FinOpsRecommendationItem): {
  label: string;
  className: string;
} {
  const upper = item.recommendation_type.toUpperCase();
  const score = typeof item.confidence_score === 'number' ? item.confidence_score : 0;
  if (upper.includes('ORPHAN') || score >= 0.9) {
    return {
      label: 'Ưu tiên cao',
      className:
        'border-red-200 bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
    };
  }
  return {
    label: 'Trung bình',
    className:
      'border-amber-200 bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
  };
}

function extractPolicyCitation(rationale: string): string | null {
  const match = rationale.match(/\|\s*Policy:\s*([^\]\n]+)/i);
  if (match && match[1]) {
    const cleaned = match[1].trim();
    return cleaned || null;
  }
  return null;
}

interface FinOpsDashboardProps {
  onSelectRecommendation?: (item: FinOpsRecommendationItem | null) => void;
}

export function FinOpsDashboard({ onSelectRecommendation }: FinOpsDashboardProps = {}) {
  const { roles } = useAuth();
  const canExecute = hasAnyRole(roles, ['FinOps', 'IT_Admin']);

  const [pluginState, setPluginState] = useState<PluginConnectionState>('LOADING');
  const [totalSavingsUsd, setTotalSavingsUsd] = useState<number>(0);
  const [items, setItems] = useState<FinOpsRecommendationItem[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<FinOpsScanResponse | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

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

  const selectedItem = items.find((i) => i.id === selectedId) ?? null;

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

  const openCount = items.filter((i) => i.status.toUpperCase() === 'OPEN').length;
  const executedItems = items.filter((i) => i.status.toUpperCase() === 'EXECUTED');
  const actualSavingsUsd = executedItems.reduce(
    (sum, item) => sum + (Number(item.estimated_monthly_savings) || 0),
    0,
  );
  const idleCount = items.filter((i) => {
    const t = i.recommendation_type.toUpperCase();
    return t.includes('IDLE') || t.includes('RIGHTSIZE');
  }).length;
  const offboardedCount = items.filter((i) =>
    i.recommendation_type.toUpperCase().includes('ORPHAN'),
  ).length;
  const saasCount = items.filter((i) =>
    i.recommendation_type.toUpperCase().includes('SAAS'),
  ).length;

  const extractedPolicy = selectedItem ? extractPolicyCitation(selectedItem.rationale) : null;

  return (
    <div className="space-y-6">
      {/* AI Plugin Status Banner */}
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
                Tự động kiểm tra mỗi 3 giây qua <code className="font-mono">/api/v1/finops/status</code>
                {lastUpdated ? ` • Cập nhật lúc: ${lastUpdated}` : ''}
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
            Plugin FinOps AI chưa kích hoạt (<code className="font-mono">docker compose --profile plugin-finops up -d</code>). Hệ thống Core vẫn hoạt động bình thường.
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

      {/* Summary KPIs */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
          <p className="text-xs font-medium text-[var(--color-text-muted)]">Đề xuất đang mở (OPEN)</p>
          <p className="mt-1 text-2xl font-bold text-[var(--color-text)]">{openCount}</p>
          <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
            Idle: {idleCount} • Offboarded: {offboardedCount} • SaaS: {saasCount}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
          <p className="text-xs font-medium text-[var(--color-text-muted)]">
            Tiết kiệm ước tính / tháng
          </p>
          <p className="mt-1 text-2xl font-bold text-[var(--color-success)]">
            ${totalSavingsUsd.toFixed(2)}
          </p>
          <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
            Expected Savings (USD • OPEN)
          </p>
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
          <p className="text-xs font-medium text-[var(--color-text-muted)]">
            Tiết kiệm thực tế (EXECUTED)
          </p>
          <p className="mt-1 text-2xl font-bold text-[var(--color-text)]">
            {executedItems.length > 0 ? `$${actualSavingsUsd.toFixed(2)}` : '—'}
          </p>
          <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
            {executedItems.length > 0
              ? `${executedItems.length} tài sản đã xác nhận thu hồi`
              : 'Chưa có dữ liệu xác nhận'}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-xs">
          <p className="text-xs font-medium text-[var(--color-text-muted)]">Tổng bản ghi AI</p>
          <p className="mt-1 text-2xl font-bold text-[var(--color-primary)]">{items.length}</p>
          <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
            Nguồn: PostgreSQL + Ollama + Qdrant
          </p>
        </div>
      </section>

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

      {/* Main Split: Recommendations List + Detail Panel */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recommendations List */}
        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs lg:col-span-7">
          <h3 className="border-b border-[var(--color-border)] pb-3 text-sm font-semibold text-[var(--color-text)]">
            Danh sách tài nguyên AI đề xuất tối ưu
          </h3>

          {items.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--color-text-muted)]">
              {pluginState === 'ONLINE'
                ? 'Không có đề xuất lãng phí nào từ FinOps AI.'
                : 'Chưa có dữ liệu đề xuất khi Plugin AI chưa Online.'}
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--color-border)]">
              {items.map((item) => {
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
                        <p className="mt-1 truncate text-xs text-[var(--color-text-secondary)]">
                          {item.rationale}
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

        {/* Detail & One-click Reclaim Panel */}
        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-xs lg:col-span-5">
          <h3 className="border-b border-[var(--color-border)] pb-3 text-sm font-semibold text-[var(--color-text)]">
            Chi tiết khuyến nghị &amp; Thu hồi
          </h3>

          {!selectedItem ? (
            <p className="py-10 text-center text-xs text-[var(--color-text-muted)]">
              Chọn một khuyến nghị từ danh sách để xem chi tiết và bằng chứng AI.
            </p>
          ) : (
            <div className="mt-4 space-y-4 text-xs">
              <dl className="space-y-2">
                {selectedItem.asset_tag && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-[var(--color-text-muted)]">Mã tài sản</dt>
                    <dd className="font-mono font-semibold text-[var(--color-text)]">
                      {selectedItem.asset_tag}
                    </dd>
                  </div>
                )}
                {selectedItem.asset_name && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-[var(--color-text-muted)]">Tên tài nguyên</dt>
                    <dd className="text-right font-medium text-[var(--color-text)]">
                      {selectedItem.asset_name}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--color-text-muted)]">Asset ID</dt>
                  <dd className="font-mono text-[var(--color-text)]">
                    {selectedItem.asset_id ?? '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--color-text-muted)]">Chi phí hiện tại</dt>
                  <dd className="font-medium text-[var(--color-text)]">
                    ${Number(selectedItem.current_monthly_cost).toFixed(2)}/tháng
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--color-text-muted)]">Tiết kiệm ước tính</dt>
                  <dd className="font-bold text-[var(--color-success)]">
                    ${Number(selectedItem.estimated_monthly_savings).toFixed(2)}/tháng
                  </dd>
                </div>
                {selectedItem.ai_model && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-[var(--color-text-muted)]">Mô hình AI</dt>
                    <dd className="font-mono text-[var(--color-text)]">{selectedItem.ai_model}</dd>
                  </div>
                )}
              </dl>

              <div>
                <p className="font-medium text-[var(--color-text-muted)]">Lý do &amp; Bằng chứng AI</p>
                <p className="mt-1 rounded-lg bg-[var(--color-surface-muted)] p-3 leading-relaxed text-[var(--color-text)]">
                  {selectedItem.rationale}
                </p>
              </div>

              {/* Policy / ISO 27001 Reference parsed from RAG rationale */}
              <div className="rounded-lg border border-[var(--color-border)] bg-slate-50 p-3">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--color-text)]">
                  <Shield className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                  <span>Tham chiếu quy chế &amp; ISO 27001</span>
                </div>
                <p className="mt-1 leading-relaxed text-[var(--color-text-secondary)]">
                  {extractedPolicy
                    ? extractedPolicy
                    : 'Không tìm thấy căn cứ phù hợp trong kho tài liệu hiện có (hoặc chưa kèm trích dẫn RAG từ Backend).'}
                </p>
              </div>

              {canExecute && selectedItem.status.toUpperCase() === 'OPEN' && (
                <button
                  type="button"
                  disabled={executingId === selectedItem.id}
                  onClick={() => setConfirmTarget(selectedItem)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-danger)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-50"
                >
                  <Zap className="h-4 w-4" />
                  Thực thi thu hồi 1 chạm
                </button>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Reclaim Confirmation Dialog */}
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
