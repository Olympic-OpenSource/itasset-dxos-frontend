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
  rawDetail?: unknown;
  /** Raw JSON body of a 422 response (e.g. Poka-yoke violations). */
  payload?: unknown;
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
  ttl?: {
    expires_at?: string | null;
    remaining_seconds?: number | null;
    state?: 'NONE' | 'ACTIVE' | 'EXPIRING' | 'EXPIRED';
  } | null;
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
  renewal?: boolean;
  source_asset_id?: string;
}

export interface SandboxQuote {
  available: boolean;
  within_budget: boolean;
  budget_configured: boolean;
  cpu: number;
  memory_mb: number;
  ttl_days: number;
  currency: string | null;
  provider: string | null;
  region: string | null;
  instance_type: string | null;
  vcpu: number | null;
  priced_memory_gb: number | null;
  hourly_price: number | null;
  catalog_monthly_price: number | null;
  estimated_period_cost: number | null;
  estimated_monthly_cost: number | null;
  budget_limit: number | null;
  current_spend: number;
  pending_commit: number;
  remaining_after: number | null;
  over_amount: number | null;
  price_unit: string;
  reason: string | null;
}

export interface DashboardMetric {
  authorized: boolean;
  count?: number | null;
  amount?: number | null;
  currency?: string | null;
}

export interface DashboardSummary {
  my_pending_requests: DashboardMetric;
  department_pending_requests: DashboardMetric;
  expiring_assets: DashboardMetric;
  open_finops_savings: DashboardMetric;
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
  /** false when the assistant refused (out of scope, RBAC, privacy guardrail). */
  allowed?: boolean;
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

export interface EmbeddedAnalyticsUrlResponse {
  iframe_url: string;
  expires_in: number;
  dashboard_id: number | string;
}

export interface InvoiceFilterPayload {
  billing_period: string;
  department_id?: string | null;
  seller_tax_code: string;
  seller_name?: string;
  seller_address?: string;
  buyer_tax_code: string;
  buyer_name: string;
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

export interface PokaYokeViolation {
  code: string;
  severity: 'ERROR' | 'WARNING';
  field_or_asset: string;
  message: string;
  remediation: string;
}

export interface InvoiceSummaryData {
  invoice_template_code: string;
  invoice_series: string;
  invoice_number: string;
  lookup_code: string;
  issue_date: string;
  issue_date_iso: string;
  signed_at: string;
  billing_period: string;
  billing_period_label: string;
  payment_method: string;
  currency: string;
  exchange_rate_vnd: number;
  department_id?: string | null;
  department_code: string;
  department_name: string;
  lead_name: string;
  seller_info: InvoicePartyInfo;
  buyer_info: InvoicePartyInfo;
  items: InvoiceLineItem[];
  taxable_subtotal_vnd: number;
  non_taxable_subtotal_vnd: number;
  total_before_tax_vnd: number;
  total_vat_vnd: number;
  total_payment_vnd: number;
  amount_in_words_vi: string;
  audit_hash: string;
  poka_yoke_status: 'POKA_YOKE_VERIFIED';
}

export interface InvoicePdfResponse {
  invoice_number: string;
  lookup_code: string;
  bucket: string;
  object_name: string;
  download_url: string;
  expires_in_seconds: number;
  audit_hash: string;
}
