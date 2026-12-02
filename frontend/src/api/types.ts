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

export interface FinOpsExecuteResponse {
  recommendation_id: string;
  status: string;
  asset_id: string | null;
  asset_status: string | null;
  audit_hash: string;
}

export interface FinOpsChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface FinOpsChatRequestPayload {
  message: string;
  history: FinOpsChatMessage[];
  context?: {
    recommendation_id?: string | null;
  };
}

export interface FinOpsChatResponse {
  reply: string;
  model?: string;
  sources?: string[];
  updated_at?: string;
  tool_calls?: string[];
}
