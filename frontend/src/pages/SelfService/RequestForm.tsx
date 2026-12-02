// SPDX-License-Identifier: Apache-2.0
import { AlertTriangle, CheckCircle2, Loader2, Send, ShieldAlert } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { createResourceRequest } from '../../api/selfService';
import type { ApiError, ResourceRequestItem, ResourceType } from '../../api/types';

interface SandboxPreset {
  id: string;
  label: string;
  cpu: number;
  ram_mb: number;
}

const SANDBOX_PRESETS: readonly SandboxPreset[] = [
  { id: 'micro', label: 'Sandbox Micro (0.5 vCPU • 256 MB RAM)', cpu: 0.5, ram_mb: 256 },
  { id: 'standard', label: 'Sandbox Standard (1 vCPU • 512 MB RAM)', cpu: 1, ram_mb: 512 },
  { id: 'custom', label: 'Tùy chỉnh thông số CPU / RAM', cpu: 0.5, ram_mb: 256 },
];

const SAAS_PACKAGES = [
  { id: 'gitlab-ultimate', label: 'GitLab Ultimate (1 Seat)' },
  { id: 'figma-pro', label: 'Figma Professional (1 Seat)' },
  { id: 'jira-software', label: 'Jira Software (1 Seat)' },
] as const;

interface FieldErrors {
  cpu?: string;
  ram_mb?: string;
  ttl_days?: string;
  reason?: string;
}

interface RequestFormProps {
  onRequestCreated?: (item: ResourceRequestItem) => void;
}

export function RequestForm({ onRequestCreated }: RequestFormProps) {
  const [resourceType, setResourceType] = useState<ResourceType>('sandbox_container');
  const [sandboxPreset, setSandboxPreset] = useState<string>('micro');
  const [cpu, setCpu] = useState<string>('0.5');
  const [ramMb, setRamMb] = useState<string>('256');
  const [saasPackage, setSaasPackage] = useState<string>(SAAS_PACKAGES[0].label);
  const [ttlDays, setTtlDays] = useState<string>('7');
  const [reason, setReason] = useState<string>('');

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [successItem, setSuccessItem] = useState<ResourceRequestItem | null>(null);

  const handlePresetChange = (presetId: string) => {
    setSandboxPreset(presetId);
    const found = SANDBOX_PRESETS.find((p) => p.id === presetId);
    if (found && presetId !== 'custom') {
      setCpu(String(found.cpu));
      setRamMb(String(found.ram_mb));
    }
  };

  const validate = (): boolean => {
    const errors: FieldErrors = {};
    const parsedTtl = Number(ttlDays);

    if (!Number.isFinite(parsedTtl) || parsedTtl <= 0 || !Number.isInteger(parsedTtl)) {
      errors.ttl_days = 'Thời hạn sử dụng phải là số nguyên dương (tính theo ngày).';
    }

    if (resourceType === 'sandbox_container') {
      const parsedCpu = Number(cpu);
      const parsedRam = Number(ramMb);
      if (!Number.isFinite(parsedCpu) || parsedCpu <= 0) {
        errors.cpu = 'Số vCPU phải lớn hơn 0.';
      }
      if (!Number.isFinite(parsedRam) || parsedRam <= 0) {
        errors.ram_mb = 'Dung lượng RAM (MB) phải lớn hơn 0.';
      }
    }

    if (reason.trim().length < 3) {
      errors.reason = 'Vui lòng nhập lý do xin cấp tài nguyên (tối thiểu 3 ký tự).';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setApiError(null);
    setSuccessItem(null);

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const specs =
        resourceType === 'sandbox_container'
          ? { cpu: Number(cpu), ram_mb: Number(ramMb) }
          : { package_name: saasPackage };

      const created = await createResourceRequest({
        resource_type: resourceType,
        specs,
        ttl_days: Number(ttlDays),
        reason: reason.trim(),
      });

      setSuccessItem(created);
      setReason('');
      onRequestCreated?.(created);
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
      {successItem && (
        <div
          role="status"
          className="mt-5 rounded-lg border border-emerald-200 bg-[var(--color-success-soft)] p-4 text-[var(--color-success)]"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-semibold">Đã gửi yêu cầu thành công</p>
              <p className="mt-1 text-xs">
                Mã đơn: <span className="font-mono font-semibold">{successItem.id}</span> • Trạng thái:{' '}
                <span className="font-semibold">
                  {successItem.status === 'PENDING' ? 'Chờ phê duyệt' : successItem.status}
                </span>
              </p>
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
                { value: 'sandbox_container', label: 'Sandbox Container' },
                { value: 'saas_license', label: 'SaaS License' },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setResourceType(option.value);
                  setFieldErrors({});
                }}
                className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                  resourceType === option.value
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
        {resourceType === 'sandbox_container' ? (
          <div className="space-y-3">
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
                    setCpu(e.target.value);
                    setSandboxPreset('custom');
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
                  value={ramMb}
                  onChange={(e) => {
                    setRamMb(e.target.value);
                    setSandboxPreset('custom');
                  }}
                  className="mt-1 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] focus:border-[var(--color-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--color-primary)]"
                />
                {fieldErrors.ram_mb && (
                  <p className="mt-1 text-xs text-[var(--color-danger)]">{fieldErrors.ram_mb}</p>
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
            Thời hạn sử dụng (ngày)
          </label>
          <input
            id="ttl-days"
            type="number"
            min="1"
            value={ttlDays}
            onChange={(e) => setTtlDays(e.target.value)}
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

        <button
          type="submit"
          disabled={isSubmitting}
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
