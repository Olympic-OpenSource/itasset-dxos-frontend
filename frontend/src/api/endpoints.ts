// SPDX-License-Identifier: Apache-2.0

/**
 * Centralized API endpoint paths relative to VITE_API_BASE_URL (APISIX Gateway).
 * Business endpoints for H-P-D-I will be added once Backend contracts are finalized.
 */
export const API_ENDPOINTS = {
  HEALTH: '/health',
  ME: '/me',
} as const;
