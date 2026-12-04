// SPDX-License-Identifier: Apache-2.0
import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type {
  FinOpsChatRequestPayload,
  FinOpsChatResponse,
  FinOpsExecuteResponse,
  FinOpsScanResponse,
  FinOpsStatusResponse,
} from './types';

export async function fetchFinOpsStatus(): Promise<FinOpsStatusResponse> {
  const response = await apiClient.get<FinOpsStatusResponse>(API_ENDPOINTS.FINOPS_STATUS);
  return response.data;
}

export async function fetchFinOpsRecommendations(): Promise<FinOpsStatusResponse> {
  const response = await apiClient.get<FinOpsStatusResponse>(
    API_ENDPOINTS.FINOPS_RECOMMENDATIONS,
  );
  return response.data;
}

export async function triggerFinOpsScan(): Promise<FinOpsScanResponse> {
  const response = await apiClient.post<FinOpsScanResponse>(
    API_ENDPOINTS.FINOPS_SCAN,
    undefined,
    { timeout: 180_000 },
  );
  return response.data;
}

export async function executeFinOpsRecommendation(recId: string): Promise<FinOpsExecuteResponse> {
  const response = await apiClient.post<FinOpsExecuteResponse>(
    API_ENDPOINTS.FINOPS_EXECUTE(recId),
  );
  return response.data;
}

export async function sendFinOpsChatMessage(
  payload: FinOpsChatRequestPayload,
): Promise<FinOpsChatResponse> {
  const response = await apiClient.post<FinOpsChatResponse>(API_ENDPOINTS.FINOPS_CHAT, payload);
  return response.data;
}
