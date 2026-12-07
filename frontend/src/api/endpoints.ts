// SPDX-License-Identifier: Apache-2.0

/**
 * Centralized API endpoint paths relative to VITE_API_BASE_URL (APISIX Gateway).
 * Aligned with itasset-dxos-backend (app/main.py & docs/mock_responses.json).
 */
export const API_ENDPOINTS = {
  HEALTH: '/health',
  ME: '/me',
  ASSETS: '/assets',
  USERS: '/users',
  REQUESTS: '/requests',
  SANDBOX_QUOTE: '/sandbox/quote',
  DASHBOARD_SUMMARY: '/dashboard/summary',
  REQUEST_DECISION: (id: string) => `/requests/${encodeURIComponent(id)}/decision`,
  HR_OFFBOARD: (userId: string) => `/hr/offboard/${encodeURIComponent(userId)}`,
  AUDIT_TRAIL: '/audit/trail',
  AUDIT_VERIFY: '/audit/verify',
  FINOPS_STATUS: '/finops/status',
  FINOPS_RECOMMENDATIONS: '/finops/recommendations',
  FINOPS_EXPORT: '/finops/recommendations/export',
  FINOPS_SCAN: '/finops/scan',
  FINOPS_EXECUTE: (recId: string) => `/finops/execute/${encodeURIComponent(recId)}`,
  ANALYTICS_METABASE_EMBED: '/analytics/metabase/embed',
  ANALYTICS_EMBEDDED_URL: '/analytics/embedded-url',
  CHATBOT_CAPABILITIES: '/chatbot/capabilities',
  CHATBOT_ASK: '/chatbot/ask',
  INVOICES_VALIDATE: '/invoices/validate',
  INVOICES_EXPORT_XML: '/invoices/export-xml',
  INVOICES_GENERATE_PDF: '/invoices/generate-pdf',
} as const;
