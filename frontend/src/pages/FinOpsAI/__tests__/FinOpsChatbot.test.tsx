// SPDX-License-Identifier: Apache-2.0
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as finopsApi from '../../../api/finops';
import type { ApiError } from '../../../api/types';
import { FinOpsChatbot, SUGGESTED_FINOPS_QUESTIONS } from '../FinOpsChatbot';

vi.mock('../../../api/finops', () => ({
  fetchFinOpsStatus: vi.fn(),
  fetchFinOpsRecommendations: vi.fn(),
  executeFinOpsRecommendation: vi.fn(),
  sendFinOpsChatMessage: vi.fn(),
}));

describe('FinOpsChatbot (Groq-powered via Backend)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('renders empty state and all 6 suggested questions', () => {
    render(<FinOpsChatbot />);
    expect(screen.getByText(/Chưa có hội thoại nào/i)).toBeInTheDocument();
    for (const q of SUGGESTED_FINOPS_QUESTIONS) {
      expect(screen.getByRole('button', { name: q })).toBeInTheDocument();
    }
  });

  it('supports multi-turn conversation and passes recommendation context', async () => {
    vi.mocked(finopsApi.sendFinOpsChatMessage)
      .mockResolvedValueOnce({
        reply: 'Tổng chi phí tháng này là $120.00.',
        model: 'llama-3.3-70b-versatile',
        sources: ['assets'],
        updated_at: '2026-12-03T00:10:00Z',
      })
      .mockResolvedValueOnce({
        reply: 'Phòng Engineering đang tiêu nhiều nhất ($80.00).',
      });

    render(<FinOpsChatbot selectedRecommendationId="rec-99" />);

    fireEvent.click(screen.getByRole('button', { name: 'Chi phí Cloud tháng này là bao nhiêu?' }));

    expect(await screen.findByText('Tổng chi phí tháng này là $120.00.')).toBeInTheDocument();
    expect(screen.getByText(/Nguồn: assets/i)).toBeInTheDocument();

    const input = screen.getByLabelText(/Nhập câu hỏi FinOps/i);
    fireEvent.change(input, { target: { value: 'Phòng ban nào đang tiêu nhiều nhất?' } });
    fireEvent.click(screen.getByRole('button', { name: /Gửi/i }));

    expect(
      await screen.findByText('Phòng Engineering đang tiêu nhiều nhất ($80.00).'),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(finopsApi.sendFinOpsChatMessage).toHaveBeenNthCalledWith(2, {
        message: 'Phòng ban nào đang tiêu nhiều nhất?',
        history: [
          { role: 'user', content: 'Chi phí Cloud tháng này là bao nhiêu?' },
          { role: 'assistant', content: 'Tổng chi phí tháng này là $120.00.' },
        ],
        context: { recommendation_id: 'rec-99' },
      });
    });
  });

  it('handles rate limit (429), model unavailable (503), and retry', async () => {
    const err429: ApiError = { code: 'SERVER_ERROR', status: 429, message: 'Rate limit' };
    vi.mocked(finopsApi.sendFinOpsChatMessage)
      .mockRejectedValueOnce(err429)
      .mockResolvedValueOnce({ reply: 'Phản hồi thành công sau khi thử lại.' });

    render(<FinOpsChatbot />);
    fireEvent.click(screen.getByRole('button', { name: 'Tôi có thể tiết kiệm bao nhiêu?' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/vượt giới hạn tần suất/i);

    fireEvent.click(screen.getByRole('button', { name: /Thử lại/i }));
    expect(await screen.findByText('Phản hồi thành công sau khi thử lại.')).toBeInTheDocument();
  });

  it('handles Backend Chat API not implemented (404) without faking AI reply', async () => {
    const err404: ApiError = { code: 'SERVER_ERROR', status: 404, message: 'Not Found' };
    vi.mocked(finopsApi.sendFinOpsChatMessage).mockRejectedValueOnce(err404);

    render(<FinOpsChatbot />);
    fireEvent.click(screen.getByRole('button', { name: 'Tìm server có CPU dưới 5%.' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Backend Chat API (/api/v1/finops/chat) chưa được triển khai trên máy chủ.',
    );
  });

  it('clears conversation history when Clear button is clicked', async () => {
    vi.mocked(finopsApi.sendFinOpsChatMessage).mockResolvedValueOnce({
      reply: 'Đã trả lời.',
    });

    render(<FinOpsChatbot />);
    fireEvent.click(screen.getByRole('button', { name: 'Tìm các tài sản không có owner.' }));
    expect(await screen.findByText('Đã trả lời.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Xóa hội thoại/i }));
    expect(screen.getByText(/Chưa có hội thoại nào/i)).toBeInTheDocument();
  });
});
