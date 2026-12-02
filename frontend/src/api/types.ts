// SPDX-License-Identifier: Apache-2.0

export type ApiErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR'
  | 'UNKNOWN';

export interface ApiError {
  code: ApiErrorCode;
  status: number | null;
  message: string;
  details?: string[];
}

export interface HealthResponse {
  status: string;
  service?: string;
  timestamp?: string;
}

export interface ApprovalRequestItem {
  id: string;
  requester_name?: string;
  requester_email?: string;
  department?: string;
  resource_type: string;
  specs?: string | Record<string, unknown> | null;
  ttl_days: number;
  estimated_cost?: number | string | null;
  reason: string;
  status: string;
  created_at?: string | null;
}

export interface RequestDecisionPayload {
  decision: 'APPROVE' | 'REJECT';
  reason?: string;
}

export interface EmployeeItem {
  id: string;
  employee_code?: string;
  full_name: string;
  email: string;
  department?: string;
  role?: string;
  status: string;
  held_assets_count?: number;
  held_assets?: Array<{ id: string; name: string; status?: string }>;
}

export interface OffboardEmployeePayload {
  user_id: string;
  reason?: string;
}

export interface OffboardEmployeeResponse {
  user_id: string;
  status: string;
  keycloak_revoked?: boolean;
  sessions_terminated?: number;
  orphaned_assets_count?: number;
  message?: string;
}

export interface AuditEventItem {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  resource: string;
  result: string;
  current_hash: string;
  prev_hash?: string;
  metadata?: Record<string, unknown> | null;
}

export interface AuditVerifyResponse {
  valid: boolean;
  total_records?: number;
  verified_records?: number;
  broken_at_id?: string | null;
  reason?: string | null;
  message?: string | null;
}
