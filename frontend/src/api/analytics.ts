// SPDX-License-Identifier: Apache-2.0
import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type {
  AnalyticsAssetItem,
  AnalyticsUserItem,
  FinOpsStatusResponse,
  MetabaseEmbedResponse,
} from './types';

function unwrapListResponse<T>(data: T[] | { items?: T[]; data?: T[] } | null | undefined): T[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}

export async function fetchAnalyticsAssets(): Promise<AnalyticsAssetItem[]> {
  const response = await apiClient.get<
    AnalyticsAssetItem[] | { items?: AnalyticsAssetItem[]; data?: AnalyticsAssetItem[] }
  >(API_ENDPOINTS.ASSETS);
  return unwrapListResponse(response.data);
}

export async function fetchAnalyticsUsers(): Promise<AnalyticsUserItem[]> {
  const response = await apiClient.get<
    AnalyticsUserItem[] | { items?: AnalyticsUserItem[]; data?: AnalyticsUserItem[] }
  >(API_ENDPOINTS.USERS);
  return unwrapListResponse(response.data);
}

export async function fetchAnalyticsFinOpsRecommendations(): Promise<FinOpsStatusResponse> {
  const response = await apiClient.get<FinOpsStatusResponse>(
    API_ENDPOINTS.FINOPS_RECOMMENDATIONS,
  );
  return response.data;
}

export async function fetchMetabaseEmbedUrl(dashboardId?: number): Promise<MetabaseEmbedResponse> {
  const response = await apiClient.get<MetabaseEmbedResponse>(
    API_ENDPOINTS.ANALYTICS_METABASE_EMBED,
    dashboardId ? { params: { dashboard_id: dashboardId } } : undefined,
  );
  return response.data;
}
