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

export type ResourceType = 'sandbox_container' | 'saas_license';

export interface ResourceSpecs {
  cpu?: number;
  ram_mb?: number;
  plan?: string;
  package_name?: string;
  [key: string]: unknown;
}

export interface AssetItem {
  id: string;
  name: string;
  resource_type: ResourceType | string;
  specs?: string | ResourceSpecs | null;
  status: string;
  granted_at?: string | null;
  expires_at?: string | null;
  owner_id?: string;
}

export interface CreateResourceRequestPayload {
  resource_type: ResourceType;
  specs: ResourceSpecs;
  ttl_days: number;
  reason: string;
}

export interface ResourceRequestItem {
  id: string;
  resource_type: ResourceType | string;
  specs?: string | ResourceSpecs | null;
  ttl_days: number;
  reason: string;
  status: string;
  created_at?: string | null;
}
