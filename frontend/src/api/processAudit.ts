// SPDX-License-Identifier: Apache-2.0
import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type {
  ApprovalRequestItem,
  AuditEventItem,
  AuditVerifyResponse,
  EmployeeItem,
  OffboardEmployeePayload,
  OffboardEmployeeResponse,
  RequestDecisionPayload,
} from './types';

function unwrapList<T>(data: T[] | { items?: T[]; data?: T[] }): T[] {
  if (Array.isArray(data)) {
    return data;
  }
  if (Array.isArray(data?.items)) {
    return data.items;
  }
  if (Array.isArray(data?.data)) {
    return data.data;
  }
  return [];
}

export async function fetchApprovalRequests(): Promise<ApprovalRequestItem[]> {
  const response = await apiClient.get<
    ApprovalRequestItem[] | { items?: ApprovalRequestItem[]; data?: ApprovalRequestItem[] }
  >(API_ENDPOINTS.REQUESTS);
  return unwrapList(response.data);
}

export async function submitRequestDecision(
  requestId: string,
  payload: RequestDecisionPayload,
): Promise<ApprovalRequestItem> {
  const response = await apiClient.post<ApprovalRequestItem>(
    API_ENDPOINTS.REQUEST_DECISION(requestId),
    payload,
  );
  return response.data;
}

export async function fetchEmployees(): Promise<EmployeeItem[]> {
  const response = await apiClient.get<
    EmployeeItem[] | { items?: EmployeeItem[]; data?: EmployeeItem[] }
  >(API_ENDPOINTS.HR_EMPLOYEES);
  return unwrapList(response.data);
}

export async function offboardEmployee(
  payload: OffboardEmployeePayload,
): Promise<OffboardEmployeeResponse> {
  const response = await apiClient.post<OffboardEmployeeResponse>(
    API_ENDPOINTS.HR_OFFBOARD,
    payload,
  );
  return response.data;
}

export async function fetchAuditTrail(): Promise<AuditEventItem[]> {
  const response = await apiClient.get<
    AuditEventItem[] | { items?: AuditEventItem[]; data?: AuditEventItem[] }
  >(API_ENDPOINTS.AUDIT_TRAIL);
  return unwrapList(response.data);
}

export async function verifyAuditChain(): Promise<AuditVerifyResponse> {
  const response = await apiClient.get<AuditVerifyResponse>(API_ENDPOINTS.AUDIT_VERIFY);
  return response.data;
}
