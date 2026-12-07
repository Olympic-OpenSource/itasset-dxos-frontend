// SPDX-License-Identifier: Apache-2.0
import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type { AnalyticsUserItem, ApiError } from './types';

/** Request body accepted by POST /invoices/{validate,export-xml,generate-pdf}. */
export interface InvoiceFilterPayload {
  billing_period: string;
  department_id?: string | null;
  seller_tax_code?: string;
  seller_name?: string;
  seller_address?: string;
  buyer_tax_code?: string;
  buyer_name?: string;
  buyer_address?: string;
  exchange_rate_vnd?: number;
}

export interface InvoicePartyInfo {
  name: string;
  tax_code: string;
  address: string;
  department_code?: string | null;
  lead_name?: string | null;
}

export interface InvoiceLineItem {
  stt: number;
  asset_id: string;
  asset_tag: string;
  name: string;
  asset_type: string;
  unit: string;
  quantity: number;
  unit_price_vnd: number;
  amount_before_tax_vnd: number;
  vat_rate: string;
  vat_amount_vnd: number;
  total_amount_vnd: number;
}

export interface InvoiceSummary {
  invoice_template_code: string;
  invoice_series: string;
  invoice_number: string;
  lookup_code: string;
  issue_date: string;
  issue_date_iso?: string;
  signed_at?: string;
  billing_period: string;
  billing_period_label: string;
  payment_method?: string;
  currency?: string;
  exchange_rate_vnd: number;
  department_id?: string | null;
  department_code: string;
  department_name: string;
  lead_name: string;
  seller_info: InvoicePartyInfo;
  buyer_info: InvoicePartyInfo;
  items: InvoiceLineItem[];
  taxable_subtotal_vnd?: number;
  non_taxable_subtotal_vnd?: number;
  total_before_tax_vnd: number;
  total_vat_vnd: number;
  total_payment_vnd: number;
  amount_in_words_vi: string;
  audit_hash: string;
  poka_yoke_status: 'POKA_YOKE_VERIFIED';
  signature_status?: 'UNSIGNED';
}

export interface GeneratePdfResult {
  invoice_number: string;
  lookup_code: string;
  bucket: string;
  object_name: string;
  download_url: string;
  expires_in_seconds: number;
  audit_hash: string;
  audit_trail_hash?: string;
  signature_status?: 'UNSIGNED';
}

export interface PokaYokeViolation {
  code: string;
  severity: 'ERROR' | 'WARNING';
  field_or_asset: string;
  message: string;
  remediation: string;
}

export interface PokaYokeFailure {
  message: string;
  violations: PokaYokeViolation[];
}

export interface InvoiceXmlFile {
  blob: Blob;
  filename: string;
  contentHash: string | null;
}

export interface InvoiceDepartmentOption {
  id: string;
  label: string;
}

export async function validateInvoice(payload: InvoiceFilterPayload): Promise<InvoiceSummary> {
  const response = await apiClient.post<InvoiceSummary>(API_ENDPOINTS.INVOICES_VALIDATE, payload);
  return response.data;
}

function filenameFromDisposition(header: unknown, fallback: string): string {
  if (typeof header !== 'string') return fallback;
  const match = /filename="?([^";]+)"?/i.exec(header);
  return match?.[1] ?? fallback;
}

export async function exportInvoiceXml(payload: InvoiceFilterPayload): Promise<InvoiceXmlFile> {
  // Default response handling keeps JSON error bodies parseable (422 Poka-yoke) while a
  // successful XML body arrives as text.
  const response = await apiClient.post<string>(API_ENDPOINTS.INVOICES_EXPORT_XML, payload, {
    headers: { Accept: 'application/xml, application/json' },
    timeout: 60_000,
  });
  const text = typeof response.data === 'string' ? response.data : String(response.data ?? '');
  const headers = (response.headers ?? {}) as Record<string, unknown>;
  const contentHash = headers['x-invoice-content-hash'];
  return {
    blob: new Blob([text], { type: 'application/xml;charset=utf-8' }),
    filename: filenameFromDisposition(
      headers['content-disposition'],
      `hoadon_qd1450_${payload.billing_period}.xml`,
    ),
    contentHash: typeof contentHash === 'string' ? contentHash : null,
  };
}

export async function generateInvoicePdf(payload: InvoiceFilterPayload): Promise<GeneratePdfResult> {
  const response = await apiClient.post<GeneratePdfResult>(
    API_ENDPOINTS.INVOICES_GENERATE_PDF,
    payload,
    { timeout: 60_000 },
  );
  return response.data;
}

/** Departments derived from /users (no dedicated departments endpoint in Core v1.0.0). */
export async function fetchInvoiceDepartments(): Promise<InvoiceDepartmentOption[]> {
  const response = await apiClient.get<
    AnalyticsUserItem[] | { items?: AnalyticsUserItem[]; data?: AnalyticsUserItem[] }
  >(API_ENDPOINTS.USERS);
  const raw = response.data;
  const users = Array.isArray(raw) ? raw : (raw?.items ?? raw?.data ?? []);
  const byId = new Map<string, string>();
  for (const user of users) {
    if (!user.department_id || byId.has(user.department_id)) continue;
    const code = user.department_code ?? '';
    const name = user.department_name ?? '';
    const label = code && name ? `${code} — ${name}` : code || name || user.department_id;
    byId.set(user.department_id, label);
  }
  return [...byId.entries()]
    .map(([id, label]) => ({ id, label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'vi'));
}

function isViolation(value: unknown): value is PokaYokeViolation {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return typeof v.code === 'string' && typeof v.message === 'string';
}

/** Returns the Poka-yoke failure carried by a normalized 422 ApiError, or null. */
export function extractPokaYokeFailure(error: unknown): PokaYokeFailure | null {
  if (!error || typeof error !== 'object') return null;
  const apiError = error as Partial<ApiError>;
  if (apiError.status !== 422) {
    return null;
  }
  const detailFromPayload =
    apiError.payload && typeof apiError.payload === 'object'
      ? (apiError.payload as { detail?: unknown }).detail
      : undefined;
  const detail = detailFromPayload ?? apiError.rawDetail;
  if (!detail || typeof detail !== 'object' || Array.isArray(detail)) return null;
  const d = detail as { code?: unknown; message?: unknown; violations?: unknown };
  if (d.code !== 'POKA_YOKE_FAILED' || !Array.isArray(d.violations)) return null;
  return {
    message: typeof d.message === 'string' ? d.message : 'Chứng từ vi phạm quy tắc Poka-yoke',
    violations: d.violations.filter(isViolation).map((v) => ({
      code: v.code,
      severity: v.severity === 'WARNING' ? 'WARNING' : 'ERROR',
      field_or_asset: typeof v.field_or_asset === 'string' ? v.field_or_asset : '',
      message: v.message,
      remediation: typeof v.remediation === 'string' ? v.remediation : '',
    })),
  };
}

export function errorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && typeof (error as ApiError).message === 'string') {
    return (error as ApiError).message;
  }
  return fallback;
}
