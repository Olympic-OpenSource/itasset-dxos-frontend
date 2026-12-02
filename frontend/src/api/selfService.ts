// SPDX-License-Identifier: Apache-2.0
import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type {
  AssetItem,
  CreateResourceRequestPayload,
  ResourceRequestItem,
} from './types';

function unwrapListResponse<T>(data: T[] | { items?: T[]; data?: T[] }): T[] {
  if (Array.isArray(data)) {
    return data;
  }
  if (Array.isArray(data?.items)) {
    return data.items;
  }
  if (Array.isArray(data?.data)) {
    return data.data;
  }
  return [];
}

export async function fetchMyAssets(): Promise<AssetItem[]> {
  const response = await apiClient.get<AssetItem[] | { items?: AssetItem[]; data?: AssetItem[] }>(
    API_ENDPOINTS.ASSETS,
  );
  return unwrapListResponse(response.data);
}

export async function fetchMyRequests(): Promise<ResourceRequestItem[]> {
  const response = await apiClient.get<
    ResourceRequestItem[] | { items?: ResourceRequestItem[]; data?: ResourceRequestItem[] }
  >(API_ENDPOINTS.REQUESTS);
  return unwrapListResponse(response.data);
}

export async function createResourceRequest(
  payload: CreateResourceRequestPayload,
): Promise<ResourceRequestItem> {
  const response = await apiClient.post<ResourceRequestItem>(API_ENDPOINTS.REQUESTS, payload);
  return response.data;
}
