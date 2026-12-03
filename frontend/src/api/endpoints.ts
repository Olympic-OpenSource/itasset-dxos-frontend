// SPDX-License-Identifier: Apache-2.0

/**
 * Centralized API endpoint paths relative to VITE_API_BASE_URL (APISIX Gateway).
 */
export const API_ENDPOINTS = {
  HEALTH: '/health',
  ME: '/me',
  FINOPS_STATUS: '/finops/status',
  FINOPS_RECOMMENDATIONS: '/finops/recommendations',
  FINOPS_SCAN: '/finops/scan',
  FINOPS_EXECUTE: (recId: string) => `/finops/execute/${encodeURIComponent(recId)}`,
  FINOPS_CHAT: '/finops/chat',
} as const;
