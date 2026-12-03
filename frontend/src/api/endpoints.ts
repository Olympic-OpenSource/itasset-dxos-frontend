// SPDX-License-Identifier: Apache-2.0

/**
 * Centralized API endpoint paths relative to VITE_API_BASE_URL (APISIX Gateway).
 */
export const API_ENDPOINTS = {
  HEALTH: '/health',
  ME: '/me',
  ASSETS: '/assets',
  USERS: '/users',
  FINOPS_RECOMMENDATIONS: '/finops/recommendations',
} as const;
