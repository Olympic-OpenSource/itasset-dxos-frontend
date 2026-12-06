// SPDX-License-Identifier: Apache-2.0
import { AlertTriangle, CheckCircle2, Loader2, Send, ShieldAlert } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { createResourceRequest, fetchSandboxQuote } from '../../api/selfService';
import type {
  ApiError,
  AssetRequestType,
  CreateResourceRequestResponse,
  ResourceRequestItem,
  SandboxQuote,
} from '../../api/types';

interface SandboxPreset {
  id: string;
  label: string;
  cpu: number;
  memory_mb: number;
}

const SANDBOX_PRESETS: readonly SandboxPreset[] = [
  { id: 'micro', label: 'Sandbox Micro (0.5 vCPU • 256 MB RAM)', cpu: 0.5, memory_mb: 256 },
  { id: 'standard', label: 'Sandbox Standard (1 vCPU • 512 MB RAM)', cpu: 1, memory_mb: 512 },
  { id: 'custom', label: 'Tùy chỉnh thông số CPU / RAM', cpu: 0.5, memory_mb: 256 },
];

// Fallback presets until Backend exposes GET /api/v1/saas-catalog
const SAAS_PACKAGES = [
  { id: 'gitlab-ultimate', label: 'GitLab Ultimate (1 Seat)' },
  { id: 'figma-pro', label: 'Figma Professional (1 Seat)' },
  { id: 'jira-software', label: 'Jira Software (1 Seat)' },
] as const;

interface FieldErrors {
  asset_name?: string;
  cpu?: string;
  memory_mb?: string;
  ttl_days?: string;
  reason?: string;
}

interface RequestFormProps {
  onRequestCreated?: (item: ResourceRequestItem) => void;
  onClose?: () => void;
}

export function RequestForm({ onRequestCreated, onClose }: RequestFormProps) {
  const [assetType, setAssetType] = useState<AssetRequestType>('sandbox');
  const [assetName, setAssetName] = useState<string>('eng-sandbox-01');
  const [sandboxPreset, setSandboxPreset] = useState<string>('micro');
  const [cpu, setCpu] = useState<string>('0.5');
  const [memoryMb, setMemoryMb] = useState<string>('256');
  const [saasPackage, setSaasPackage] = useState<string>(SAAS_PACKAGES[0].label);
  const [ttlDays, setTtlDays] = useState<string>('7');
  const [reason, setReason] = useState<string>('');

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [successResponse, setSuccessResponse] = useState<CreateResourceRequestResponse | null>(null);
  const [quote, setQuote] = useState<SandboxQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  useEffect(() => {
    const parsedTtl = Number(ttlDays);
    const parsedCpu = assetType === 'sandbox' ? Number(cpu) : 0.5;
    const parsedRam = assetType === 'sandbox' ? Number(memoryMb) : 256;
    const configReady =
      Number.isInteger(parsedTtl) &&
      parsedTtl > 0 &&
      parsedTtl <= 14 &&
      Number.isFinite(parsedCpu) &&
      parsedCpu > 0 &&
      parsedCpu <= 4 &&
      Number.isFinite(parsedRam) &&
      parsedRam > 0 &&
      parsedRam <= 4096;
    if (!configReady) {
      setQuote(null);
      setQuoteLoading(false);
      setQuoteError(null);
      return;
    }

    let cancelled = false;
    setQuoteLoading(true);
    const timer = window.setTimeout(() => {
      void fetchSandboxQuote({ cpu: parsedCpu, memory_mb: parsedRam, ttl_days: parsedTtl })
        .then((next) => {
          if (cancelled) return;
          setQuote(next);
          setQuoteError(null);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          const mapped = err as ApiError;
          setQuote(null);
          setQuoteError(mapped?.message ?? 'Không tải được báo giá từ cloud_pricing.');
        })
        .finally(() => {
          if (!cancelled) setQuoteLoading(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [assetType, cpu, memoryMb, ttlDays]);

  const handlePresetChange = (presetId: string) => {
    setSandboxPreset(presetId);
    const found = SANDBOX_PRESETS.find((p) => p.id === presetId);
    if (found && presetId !== 'custom') {
      setCpu(String(found.cpu));
      setMemoryMb(String(found.memory_mb));
    }
  };

  const validate = (): boolean => {
    const errors: FieldErrors = {};
    const parsedTtl = Number(ttlDays);

    if (assetType === 'sandbox' && assetName.trim().length < 2) {
      errors.asset_name = 'Vui lòng nhập tên tài nguyên (tối thiểu 2 ký tự).';
    }

    if (!Number.isFinite(parsedTtl) || parsedTtl <= 0 || !Number.isInteger(parsedTtl)) {
      errors.ttl_days = 'Thời hạn sử dụng phải là số nguyên dương (tính theo ngày).';
    } else if (parsedTtl > 14) {
      errors.ttl_days = 'Thời hạn sử dụng tối đa là 14 ngày theo quy chế.';
    }

    if (assetType === 'sandbox') {
      const parsedCpu = Number(cpu);
      const parsedRam = Number(memoryMb);
      if (!Number.isFinite(parsedCpu) || parsedCpu <= 0) {
        errors.cpu = 'Số vCPU phải lớn hơn 0.';
      } else if (parsedCpu > 4) {
        errors.cpu = 'Số vCPU tối đa là 4 vCPU theo quy chế Poka-yoke.';
      }
      if (!Number.isFinite(parsedRam) || parsedRam <= 0) {
        errors.memory_mb = 'Dung lượng RAM (MB) phải lớn hơn 0.';
      } else if (parsedRam > 4096) {
        errors.memory_mb = 'Dung lượng RAM tối đa là 4096 MB theo quy chế Poka-yoke.';
      }
    }

    if (reason.trim().length < 5) {
      errors.reason = 'Vui lòng nhập lý do nghiệp vụ (tối thiểu 5 ký tự).';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setApiError(null);
    setSuccessResponse(null);

    if (!validate()) {
      return;
    }
    if (quoteLoading || quoteError || !quote?.available || !quote.within_budget) {
      return;
    }

    setIsSubmitting(true);
    try {
      const resolvedName = assetType === 'sandbox' ? assetName.trim() : saasPackage;
      const spec =
        assetType === 'sandbox'
          ? { cpu: Number(cpu), memory_mb: Number(memoryMb) }
          : { cpu: 0.5, memory_mb: 256 };

      const created = await createResourceRequest({
        asset_type: assetType,
        asset_name: resolvedName,
        spec,
        ttl_days: Number(ttlDays),
        reason: reason.trim(),
      });

      setSuccessResponse(created);
      const createdItem: ResourceRequestItem = {
        id: created.id,
        request_type: assetType,
        requested_specs: {
          asset_name: resolvedName,
          cpu: spec.cpu,
          memory_mb: spec.memory_mb,
          ttl_days: Number(ttlDays),
          estimated_monthly_cost: created.estimated_monthly_cost,
        },
        justification: reason.trim(),
        status: created.status,
      };
      setReason('');
      onRequestCreated?.(createdItem);
    } catch (err: unknown) {
      const mapped = err as ApiError;
      setApiError({
        code: mapped?.code ?? 'UNKNOWN',
        status: mapped?.status ?? null,
        message: mapped?.message ?? 'Không thể gửi yêu cầu cấp tài nguyên.',
        details: mapped?.details,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isPokaYoke422 = apiError?.status === 422 || apiError?.code === 'VALIDATION_ERROR';

  return (
    <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-xs">
      <div className="border-b border-[var(--color-border)] pb-4">
        <h2 className="text-base font-semibold text-[var(--color-text)]">
          Xin cấp tài nguyên (Request Form)
        </h2>
        <p className="mt-0.5 text-sm text-[var(--color-text-secondary)]">
          Gửi yêu cầu cấp mới Sandbox Container hoặc SaaS License. Hệ thống kiểm tra hạn mức tự động (Poka-yoke).
        </p>
      </div>

      {/* HTTP 422 Poka-yoke Alert */}
      {apiError && isPokaYoke422 && (
        <div
          role="alert"
          aria-live="assertive"
          className="mt-5 rounded-lg border-2 border-[var(--color-danger)] bg-[var(--color-danger-soft)] p-4 text-[var(--color-danger)]"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">
                Yêu cầu bị từ chối bởi luật Poka-yoke (HTTP 422)
              </p>
              {apiError.details && apiError.details.length > 0 ? (
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs font-medium">
                  {apiError.details.map((detail, idx) => (
                    <li key={`${idx}-${detail}`}>{detail}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-xs font-medium">{apiError.message}</p>
              )}
              <p className="mt-2 text-xs opacity-90">
                Vui lòng điều chỉnh lại cấu hình hoặc thời hạn sử dụng bên dưới rồi gửi lại.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Non-422 API Error */}
      {apiError && !isPokaYoke422 && (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-amber-300 bg-[var(--color-warning-soft)] p-4 text-[var(--color-warning)]"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-semibold">
                Lỗi gửi yêu cầu {apiError.status ? `(HTTP ${apiError.status})` : ''}
              </p>
              <p className="mt-1 text-xs">{apiError.message}</p>
            </div>
          </div>
        </div>
      )}

      {/* Success Banner */}
      {successResponse && (
        <div
          role="status"
          className="mt-5 rounded-lg border border-emerald-200 bg-[var(--color-success-soft)] p-4 text-[var(--color-success)]"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-semibold">Đã gửi yêu cầu thành công</p>
              <p className="mt-1 text-xs">
                Mã đơn: <span className="font-mono font-semibold">{successResponse.id}</span> • Trạng thái:{' '}
                <span className="font-semibold">
                  {successResponse.status === 'PENDING' ? 'Chờ phê duyệt' : successResponse.status}
                </span>
                {typeof successResponse.estimated_monthly_cost === 'number' && (
                  <> • Chi phí dự kiến: ${successResponse.estimated_monthly_cost}/tháng</>
                )}
              </p>
              {successResponse.webhook?.status && (
                <p className="mt-1 text-xs">
                  Chat / n8n Webhook: <span className="font-semibold">{successResponse.webhook.status}</span>
                </p>
              )}
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-3 inline-flex items-center rounded-md border border-emerald-300 bg-white px-3 py-1 text-xs font-medium text-[var(--color-success)] hover:bg-emerald-50"
                >
                  Đóng biểu mẫu
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4" noValidate>
        {/* Resource Type */}
        <div>
          <label className="block text-sm font-medium text-[var(--color-text)]">
            Loại tài nguyên
          </label>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {(
              [
                { value: 'sandbox', label: 'Sandbox Container' },
                { value: 'saas', label: 'SaaS License' },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setAssetType(option.value);
                  setFieldErrors({});
                }}
                className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                  assetType === option.value
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Specs / Package */}
        {assetType === 'sandbox' ? (
          <div className="space-y-3">
            <div>
              <label
                htmlFor="asset-name-input"
                className="block text-sm font-medium text-[var(--color-text)]"
              >
                Tên tài nguyên / Sandbox
              </label>
              <input
                id="asset-name-input"
                type="text"
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                placeholder="Ví dụ: eng-sandbox-01"
                className="mt-1.5 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
              />
              {fieldErrors.asset_name && (
                <p className="mt-1 text-xs text-[var(--color-danger)]">{fieldErrors.asset_name}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="sandbox-preset"
                className="block text-sm font-medium text-[var(--color-text)]"
              >
                Gói cấu hình Sandbox
              </label>
              <select
                id="sandbox-preset"
                value={sandboxPreset}
                onChange={(e) => handlePresetChange(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
              >
                {SANDBOX_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="cpu-input" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  Số vCPU
                </label>
                <input
                  id="cpu-input"
                  type="number"
                  step="0.5"
                  min="0.1"
                  value={cpu}
                  onChange={(e) => {
                    const next = e.target.value;
                    setCpu(next);
                    setSandboxPreset('custom');
                    const parsed = Number(next);
                    setFieldErrors((prev) => ({
                      ...prev,
                      cpu:
                        !Number.isFinite(parsed) || parsed <= 0
                          ? 'Số vCPU phải lớn hơn 0.'
                          : parsed > 4
                            ? 'Số vCPU tối đa là 4 vCPU theo quy chế Poka-yoke.'
                            : undefined,
                    }));
                  }}
                  className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                />
                {fieldErrors.cpu && (
                  <p className="mt-1 text-xs text-[var(--color-danger)]">{fieldErrors.cpu}</p>
                )}
              </div>

              <div>
                <label htmlFor="ram-input" className="block text-xs font-medium text-[var(--color-text-secondary)]">
                  RAM (MB)
                </label>
                <input
                  id="ram-input"
                  type="number"
                  step="64"
                  min="64"
                  value={memoryMb}
                  onChange={(e) => {
                    const next = e.target.value;
                    setMemoryMb(next);
                    setSandboxPreset('custom');
                    const parsed = Number(next);
                    setFieldErrors((prev) => ({
                      ...prev,
                      memory_mb:
                        !Number.isFinite(parsed) || parsed <= 0
                          ? 'Dung lượng RAM (MB) phải lớn hơn 0.'
                          : parsed > 4096
                            ? 'Dung lượng RAM tối đa là 4096 MB theo quy chế Poka-yoke.'
                            : undefined,
                    }));
                  }}
                  className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                />
                {fieldErrors.memory_mb && (
                  <p className="mt-1 text-xs text-[var(--color-danger)]">{fieldErrors.memory_mb}</p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div>
            <label
              htmlFor="saas-package"
              className="block text-sm font-medium text-[var(--color-text)]"
            >
              Gói phần mềm SaaS
            </label>
            <select
              id="saas-package"
              value={saasPackage}
              onChange={(e) => setSaasPackage(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
            >
              {SAAS_PACKAGES.map((pkg) => (
                <option key={pkg.id} value={pkg.label}>
                  {pkg.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* TTL Days */}
        <div>
          <label
            htmlFor="ttl-days"
            className="block text-sm font-medium text-[var(--color-text)]"
          >
            Thời hạn sử dụng (ngày, tối đa 14 ngày theo quy chế)
          </label>
          <input
            id="ttl-days"
            type="number"
            min="1"
            value={ttlDays}
            onChange={(e) => {
              const next = e.target.value;
              setTtlDays(next);
              const parsed = Number(next);
              setFieldErrors((prev) => ({
                ...prev,
                ttl_days:
                  !Number.isInteger(parsed) || parsed <= 0
                    ? 'Thời hạn sử dụng phải là số nguyên dương (tính theo ngày).'
                    : parsed > 14
                      ? 'Thời hạn sử dụng tối đa là 14 ngày theo quy chế.'
                      : undefined,
              }));
            }}
            className="mt-1.5 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
          />
          {fieldErrors.ttl_days && (
            <p className="mt-1 text-xs text-[var(--color-danger)]">{fieldErrors.ttl_days}</p>
          )}
        </div>

        {/* Reason */}
        <div>
          <label
            htmlFor="request-reason"
            className="block text-sm font-medium text-[var(--color-text)]"
          >
            Lý do xin cấp tài nguyên
          </label>
          <textarea
            id="request-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ví dụ: Dựng môi trường kiểm thử tích hợp API cho sprint hiện tại..."
            className="mt-1.5 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
          />
          {fieldErrors.reason && (
            <p className="mt-1 text-xs text-[var(--color-danger)]">{fieldErrors.reason}</p>
          )}
        </div>

        <SandboxQuotePanel quote={quote} loading={quoteLoading} error={quoteError} />

        <button
          type="submit"
          disabled={
            isSubmitting ||
            quoteLoading ||
            Boolean(quoteError) ||
            !quote?.available ||
            !quote.within_budget
          }
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Đang gửi yêu cầu...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Gửi yêu cầu cấp tài nguyên
            </>
          )}
        </button>
      </form>
    </section>
  );
}

function formatUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
}

function SandboxQuotePanel({
  quote,
  loading,
  error,
}: {
  quote: SandboxQuote | null;
  loading: boolean;
  error: string | null;
}) {
  return (
    <div
      className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 p-4"
      data-testid="sandbox-quote"
    >
      <p className="text-sm font-semibold text-[var(--color-text)]">Báo giá sandbox</p>
      <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
        Đơn giá lấy từ bảng cloud_pricing. Chi phí = đơn giá giờ × 24 × số ngày.
      </p>
      {loading && (
        <p className="mt-3 flex items-center gap-2 text-xs text-[var(--color-text-secondary)]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Đang tính báo giá...
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-xs font-medium text-[var(--color-danger)]">
          {error} Không thể gửi yêu cầu khi chưa có báo giá.
        </p>
      )}
      {!loading && !error && quote && !quote.available && (
        <p role="alert" className="mt-3 text-xs font-medium text-[var(--color-danger)]">
          Không có báo giá khả dụng cho cấu hình này. Không thể gửi yêu cầu.
        </p>
      )}
      {!loading && quote?.available && (
        <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
          <div>
            <dt className="text-[var(--color-text-muted)]">Nhà cung cấp</dt>
            <dd className="font-medium text-[var(--color-text)]">
              {quote.provider ?? '—'}
              {quote.region ? ` · ${quote.region}` : ''}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--color-text-muted)]">SKU</dt>
            <dd className="font-medium text-[var(--color-text)]">{quote.instance_type ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-[var(--color-text-muted)]">CPU / RAM yêu cầu</dt>
            <dd className="font-medium text-[var(--color-text)]">
              {quote.cpu} vCPU · {quote.memory_mb} MB
            </dd>
          </div>
          <div>
            <dt className="text-[var(--color-text-muted)]">Đơn giá</dt>
            <dd className="font-medium text-[var(--color-text)]">
              {formatUsd(quote.hourly_price)} / giờ · {quote.currency}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--color-text-muted)]">Thời hạn</dt>
            <dd className="font-medium text-[var(--color-text)]">{quote.ttl_days} ngày</dd>
          </div>
          <div>
            <dt className="text-[var(--color-text-muted)]">Chi phí dự kiến</dt>
            <dd className="font-semibold text-[var(--color-text)]">{formatUsd(quote.estimated_period_cost)}</dd>
          </div>
          <div>
            <dt className="text-[var(--color-text-muted)]">Ngân sách phòng ban</dt>
            <dd className="font-medium text-[var(--color-text)]">
              {quote.budget_configured ? formatUsd(quote.budget_limit) : 'Chưa đặt hạn mức'}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--color-text-muted)]">Đã dùng / đơn chờ</dt>
            <dd className="font-medium text-[var(--color-text)]">
              {formatUsd(quote.current_spend)} · {formatUsd(quote.pending_commit)}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-[var(--color-text-muted)]">Còn lại sau yêu cầu này</dt>
            <dd className="font-semibold text-[var(--color-text)]">
              {quote.budget_configured ? formatUsd(quote.remaining_after) : '—'}
            </dd>
          </div>
        </dl>
      )}
      {!loading && quote?.available && !quote.within_budget && (
        <p role="alert" className="mt-3 text-xs font-semibold text-[var(--color-danger)]">
          Không thể gửi yêu cầu vì chi phí dự kiến vượt ngân sách phòng ban. Vượt{' '}
          {formatUsd(quote.over_amount)}. Ngân sách còn lại trước yêu cầu này:{' '}
          {formatUsd((quote.budget_limit ?? 0) - quote.current_spend - quote.pending_commit)}.
        </p>
      )}
    </div>
  );
}
