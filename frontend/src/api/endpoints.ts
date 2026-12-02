// SPDX-License-Identifier: Apache-2.0

/**
 * Centralized API endpoint paths relative to VITE_API_BASE_URL (APISIX Gateway).
 */
export const API_ENDPOINTS = {
  HEALTH: '/health',
  ME: '/me',
  REQUESTS: '/requests',
  REQUEST_DECISION: (id: string) => `/requests/${encodeURIComponent(id)}/decision`,
  HR_EMPLOYEES: '/hr/employees',
  HR_OFFBOARD: '/hr/offboard',
  AUDIT_TRAIL: '/audit/trail',
  AUDIT_VERIFY: '/audit/verify',
} as const;
