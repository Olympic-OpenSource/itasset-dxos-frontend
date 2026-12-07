// SPDX-License-Identifier: Apache-2.0
import { apiClient } from './client';
import { API_ENDPOINTS } from './endpoints';
import type {
  ChatbotAskResponse,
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
  const body: {
    question: string;
    history?: FinOpsChatRequestPayload['history'];
    context?: FinOpsChatRequestPayload['context'];
  } = {
    question: payload.message.slice(0, 1000),
  };
  if (payload.history.length > 0) {
    body.history = payload.history;
  }
  if (payload.context) {
    body.context = payload.context;
  }
  // Backend AI path (Groq agent / local LLM) is bounded at ~30 s; keep the UI deadline above it.
  const response = await apiClient.post<ChatbotAskResponse>(API_ENDPOINTS.CHATBOT_ASK, body, {
    timeout: 60_000,
  });
  const data = response.data;
  return {
    reply: data.answer,
    model: data.model,
    sources: data.sources,
    tool_calls: data.intent ? [data.intent] : undefined,
    allowed: data.allowed,
    updated_at: new Date().toISOString(),
  };
}
