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

export type AssetRequestType = 'sandbox' | 'saas';

export interface ResourceSpecs {
  asset_name?: string;
  cpu?: number;
  memory_mb?: number;
  ttl_days?: number;
  estimated_monthly_cost?: number;
  container_id?: string;
  expires_at?: string;
  package_name?: string;
  plan?: string;
  [key: string]: unknown;
}

export interface AssetItem {
  id: string;
  asset_tag?: string;
  name: string;
  asset_type: string;
  status: string;
  serial_or_external_id?: string | null;
  department_id?: string | null;
  assigned_to?: string | null;
  specs?: ResourceSpecs | string | null;
  monthly_cost?: number | null;
  currency?: string;
  purchased_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface FinOpsRecommendationItem {
  id: string;
  asset_id: string | null;
  asset_tag?: string | null;
  asset_name?: string | null;
  asset_type?: string | null;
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

export interface CreateResourceRequestPayload {
  asset_type: AssetRequestType;
  asset_name: string;
  spec: {
    cpu: number;
    memory_mb: number;
  };
  ttl_days: number;
  reason: string;
}

export interface CreateResourceRequestResponse {
  id: string;
  status: string;
  estimated_monthly_cost?: number;
  audit_hash?: string;
  webhook?: {
    status?: string;
    http_status?: number;
  };
}

export interface ResourceRequestItem {
  id: string;
  requester_id?: string;
  requester_name?: string;
  requester_email?: string;
  department?: string;
  department_id?: string;
  asset_id?: string | null;
  request_type: string;
  requested_specs?: ResourceSpecs | null;
  justification?: string;
  status: string;
  approver_id?: string | null;
  approved_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface RequestDecisionPayload {
  action: 'APPROVE' | 'REJECT';
  comment?: string;
}

export interface EmployeeItem {
  id: string;
  keycloak_sub?: string;
  username?: string;
  full_name: string;
  email: string;
  role?: string;
  department_id?: string;
  department_code?: string;
  department_name?: string;
  is_active?: boolean;
  active_asset_count?: number;
  status?: string;
}

export interface OffboardEmployeePayload {
  reason: string;
  effective_date?: string;
}

export interface OffboardEmployeeResponse {
  status: string;
  target_user_id?: string;
  target_username?: string;
  audit_hash?: string;
  webhook?: {
    status?: string;
    http_status?: number;
  };
  direct_plugin_dispatch?: {
    dispatched?: boolean;
    http_status?: number;
    error?: string;
  } | null;
  user_id?: string;
  keycloak_revoked?: boolean;
  orphaned_assets_count?: number;
  message?: string;
}

export interface AuditEventItem {
  id: number | string;
  event_id?: string;
  asset_id?: string | null;
  actor_id?: string | null;
  actor_username: string;
  action: string;
  entity_type: string;
  entity_id: string;
  payload?: Record<string, unknown> | null;
  prev_hash?: string;
  current_hash: string;
  created_at: string;
}

export interface AuditVerifyResponse {
  valid: boolean;
  total_records: number;
  broken_ids?: Array<number | string>;
  last_hash?: string | null;
  message?: string | null;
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

export interface FinOpsExecuteResponse {
  recommendation_id: string;
  status: string;
  asset_id: string | null;
  asset_status: string | null;
  audit_hash: string;
}

export interface FinOpsScanResponse {
  online: boolean;
  status?: string;
  detected_total?: number;
  created_count?: number;
  skipped_existing_open?: number;
  created_by_category?: Record<string, number>;
  total_open_recommendations?: number;
  total_open_monthly_savings_usd?: number;
}

export interface FinOpsChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface FinOpsChatRequestPayload {
  message: string;
  history: FinOpsChatMessage[];
  context?: {
    dashboard_view?: string;
    selected_metric?: string | null;
    recommendation_id?: string | null;
    recommendation_label?: string | null;
  };
}

export interface FinOpsChatResponse {
  reply: string;
  model?: string;
  sources?: string[];
  updated_at?: string;
  tool_calls?: string[];
  request_id?: string;
}

export interface ChatbotAccessDecision {
  decision: 'ALLOW' | 'DENY';
  role: string;
  scope: string;
  resource: string;
  reason: string;
}

export interface ChatbotAskResponse {
  answer: string;
  allowed: boolean;
  intent: string;
  access_decision: ChatbotAccessDecision;
  model?: string;
  sources: string[];
  redactions_applied: number;
}

export interface MetabaseEmbedResponse {
  embed_url: string;
  expires_at: string;
  dashboard_id: number;
}
