// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../client';
import { API_ENDPOINTS } from '../endpoints';
import { sendFinOpsChatMessage } from '../finops';

vi.mock('../client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('finops API chatbot adapter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends question to /chatbot/ask and maps ChatbotAskResponse to FinOpsChatResponse', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        answer: 'Tổng chi phí hiện tại là $245.50 USD.',
        allowed: true,
        intent: 'FINOPS_ANALYTICS',
        access_decision: {
          decision: 'ALLOW',
          role: 'FinOps',
          scope: 'global',
          resource: 'finops_recommendations',
          reason: 'Allowed',
        },
        sources: ['postgresql:finops_recommendations'],
        redactions_applied: 0,
      },
    });

    const result = await sendFinOpsChatMessage({
      message: 'Tóm tắt chi phí IT tháng này.',
      history: [],
    });

    expect(apiClient.post).toHaveBeenCalledWith(
      API_ENDPOINTS.CHATBOT_ASK,
      {
        question: 'Tóm tắt chi phí IT tháng này.',
      },
      { timeout: 60_000 },
    );
    expect(result.reply).toBe('Tổng chi phí hiện tại là $245.50 USD.');
    expect(result.sources).toEqual(['postgresql:finops_recommendations']);
    expect(result.tool_calls).toEqual(['FINOPS_ANALYTICS']);
  });

  it('forwards non-empty history, dashboard context, and model field', async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        answer: 'Phòng Engineering chi $980.00/tháng.',
        allowed: true,
        intent: 'FINOPS_ANALYTICS',
        access_decision: {
          decision: 'ALLOW',
          role: 'IT_Admin',
          scope: 'global',
          resource: 'finops_recommendations',
          reason: 'Allowed',
        },
        model: 'llama-3.3-70b-versatile',
        sources: ['postgresql:assets'],
        redactions_applied: 0,
      },
    });

    const result = await sendFinOpsChatMessage({
      message: 'Còn phòng ban này thì sao?',
      history: [{ role: 'user', content: 'Tóm tắt chi phí IT tháng này.' }],
      context: { dashboard_view: 'finops-ai', recommendation_label: 'az-vm-001' },
    });

    expect(apiClient.post).toHaveBeenCalledWith(
      API_ENDPOINTS.CHATBOT_ASK,
      {
        question: 'Còn phòng ban này thì sao?',
        history: [{ role: 'user', content: 'Tóm tắt chi phí IT tháng này.' }],
        context: { dashboard_view: 'finops-ai', recommendation_label: 'az-vm-001' },
      },
      { timeout: 60_000 },
    );
    expect(result.model).toBe('llama-3.3-70b-versatile');
  });
});
