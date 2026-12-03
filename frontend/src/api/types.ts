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
}

export interface HealthResponse {
  status: string;
  service?: string;
  timestamp?: string;
}

export interface FinOpsRecommendationItem {
  id: string;
  asset_id: string | null;
  recommendation_type: string;
  current_monthly_cost: number;
  estimated_monthly_savings: number;
  confidence_score?: number | null;
  rationale: string;
  ai_model?: string | null;
  status: string;
  created_at?: string | null;
  resolved_at?: string | null;
}

export interface FinOpsStatusResponse {
  online: boolean;
  total_savings_usd: number;
  items: FinOpsRecommendationItem[];
}

export interface AnalyticsAssetItem {
  id: string;
  asset_tag?: string;
  name: string;
  asset_type: string;
  status: string;
  department_id?: string | null;
  assigned_to?: string | null;
  monthly_cost: number;
  currency?: string;
  specs?: Record<string, unknown>;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface AnalyticsUserItem {
  id: string;
  username: string;
  full_name?: string | null;
  role: string;
  department_id?: string | null;
  department_code?: string | null;
  department_name?: string | null;
  is_active: boolean;
}
