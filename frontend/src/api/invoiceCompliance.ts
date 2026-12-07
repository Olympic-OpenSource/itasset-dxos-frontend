// SPDX-License-Identifier: Apache-2.0
import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type {
  ApiError,
  InvoiceFilterPayload,
  InvoicePdfResponse,
  InvoiceSummaryData,
  PokaYokeViolation,
} from './types';

export interface InvoiceDepartmentOption {
  id: string;
  code: string;
  name: string;
}

interface UsersDirectoryRow {
  department_id?: string | null;
  department_code?: string | null;
  department_name?: string | null;
}

function isViolationList(value: unknown): value is PokaYokeViolation[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof (item as PokaYokeViolation).code === 'string' &&
        typeof (item as PokaYokeViolation).message === 'string',
    )
  );
}

export async function extractPokaYokeViolations(err: unknown): Promise<PokaYokeViolation[]> {
  if (!err || typeof err !== 'object') {
    return [];
  }
  const apiErr = err as ApiError;
  let detail: unknown = apiErr.rawDetail;

  if (detail instanceof Blob) {
    try {
      const text = await detail.text();
      const parsed = JSON.parse(text) as { detail?: unknown; violations?: unknown };
      detail = parsed.detail ?? parsed;
    } catch {
      return [];
    }
  }

  if (detail && typeof detail === 'object' && 'violations' in detail) {
    const violations = (detail as { violations?: unknown }).violations;
    if (isViolationList(violations)) {
      return violations;
    }
  }
  return [];
}

export async function validateInvoiceCompliance(
  payload: InvoiceFilterPayload,
): Promise<InvoiceSummaryData> {
  const response = await apiClient.post<InvoiceSummaryData>(
    API_ENDPOINTS.INVOICES_VALIDATE,
    payload,
  );
  return response.data;
}

export async function exportInvoiceXml(payload: InvoiceFilterPayload): Promise<Blob> {
  try {
    const response = await apiClient.post<Blob>(API_ENDPOINTS.INVOICES_EXPORT_XML, payload, {
      responseType: 'blob',
    });
    return response.data;
  } catch (err: unknown) {
    const apiErr = err as ApiError;
    if (apiErr?.status === 422 && apiErr.rawDetail instanceof Blob) {
      try {
        const text = await apiErr.rawDetail.text();
        const parsed = JSON.parse(text) as { detail?: Record<string, unknown> };
        const parsedDetail = parsed.detail ?? parsed;
        throw {
          ...apiErr,
          message:
            typeof (parsedDetail as { message?: unknown }).message === 'string'
              ? String((parsedDetail as { message: string }).message)
              : apiErr.message,
          rawDetail: parsedDetail,
        } satisfies ApiError;
      } catch (parseErr) {
        if ((parseErr as ApiError)?.status === 422) {
          throw parseErr;
        }
      }
    }
    throw err;
  }
}

export async function generateInvoicePdf(
  payload: InvoiceFilterPayload,
): Promise<InvoicePdfResponse> {
  const response = await apiClient.post<InvoicePdfResponse>(
    API_ENDPOINTS.INVOICES_GENERATE_PDF,
    payload,
  );
  return response.data;
}

export async function fetchInvoiceDepartments(): Promise<InvoiceDepartmentOption[]> {
  try {
    const response = await apiClient.get<
      UsersDirectoryRow[] | { items?: UsersDirectoryRow[]; data?: UsersDirectoryRow[] }
    >(API_ENDPOINTS.USERS);
    const data = response.data;
    const rows = Array.isArray(data)
      ? data
      : Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.data)
          ? data.data
          : [];

    const byId = new Map<string, InvoiceDepartmentOption>();
    for (const row of rows) {
      if (row.department_id && !byId.has(row.department_id)) {
        const code = row.department_code || row.department_id.slice(0, 8).toUpperCase();
        const name = row.department_name || code;
        byId.set(row.department_id, { id: row.department_id, code, name });
      }
    }
    return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  } catch {
    return [];
  }
}
