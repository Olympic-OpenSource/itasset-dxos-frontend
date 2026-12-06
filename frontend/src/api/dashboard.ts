// SPDX-License-Identifier: Apache-2.0
import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type { DashboardSummary } from './types';

export async function fetchDashboardSummary(): Promise<DashboardSummary> {
  const response = await apiClient.get<DashboardSummary>(API_ENDPOINTS.DASHBOARD_SUMMARY);
  return response.data;
}
