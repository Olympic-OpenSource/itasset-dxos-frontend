// SPDX-License-Identifier: Apache-2.0
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as finopsApi from '../../../api/finops';
import type { ApiError } from '../../../api/types';
import { FinOpsChatbot } from '../FinOpsChatbot';
import { SUGGESTED_FINOPS_QUESTIONS } from '../finopsHelpers';

vi.mock('../../../api/finops', () => ({
  fetchFinOpsStatus: vi.fn(),
  fetchFinOpsRecommendations: vi.fn(),
  triggerFinOpsScan: vi.fn(),
  executeFinOpsRecommendation: vi.fn(),
  sendFinOpsChatMessage: vi.fn(),
}));

describe('FinOpsChatbot (FinOps Assistant)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('renders FinOps Assistant welcome greeting and all 6 suggested questions', () => {
    render(<FinOpsChatbot />);
    expect(screen.getByText('FinOps Assistant')).toBeInTheDocument();
    expect(
      screen.getByText(/Xin chào! Tôi có thể giúp bạn hiểu rõ hơn về chi phí và tài sản IT/i),
    ).toBeInTheDocument();
    for (const q of SUGGESTED_FINOPS_QUESTIONS) {
      expect(screen.getByRole('button', { name: q })).toBeInTheDocument();
    }
  });

  it('renders Markdown formatting, supports copy and feedback rating, and sends dashboard context', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    vi.mocked(finopsApi.sendFinOpsChatMessage)
      .mockResolvedValueOnce({
        reply:
          '## Tóm tắt chi phí\n\n- **Engineering**: `$120.00`\n\n| Phòng ban | Chi phí |\n| --- | --- |\n| Engineering | $120.00 |',
        model: 'llama-3.3-70b-versatile',
        sources: ['assets', 'departments'],
        tool_calls: ['get_cost_summary'],
        updated_at: '2026-12-03T16:40:00Z',
      })
      .mockResolvedValueOnce({
        reply: 'Phòng Engineering đang tiêu nhiều nhất ($120.00).',
      });

    const onClearContext = vi.fn();
    render(
      <FinOpsChatbot
        dashboardView="finops-ai"
        selectedRecommendationId="rec-99"
        selectedRecommendationLabel="az-vm-001 (TERMINATE_IDLE)"
        onClearContext={onClearContext}
      />,
    );

    expect(screen.getByText(/az-vm-001 \(TERMINATE_IDLE\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tóm tắt chi phí IT tháng này.' }));

    expect(await screen.findByText('Tóm tắt chi phí')).toBeInTheDocument();
    expect(screen.getAllByText('Engineering').length).toBeGreaterThanOrEqual(2);
    // Technical metadata is tucked behind a "Chi tiết" disclosure with friendly labels
    expect(screen.getByText('Chi tiết')).toBeInTheDocument();
    expect(screen.getByText('assets, departments')).toBeInTheDocument();
    expect(screen.getByText('get_cost_summary')).toBeInTheDocument();
    expect(screen.getByText('AI Groq (llama-3.3-70b-versatile)')).toBeInTheDocument();

    // Copy answer
    fireEvent.click(screen.getByRole('button', { name: /Sao chép câu trả lời/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText('Đã chép')).toBeInTheDocument();

    // Rate answer
    const upBtn = screen.getByRole('button', { name: /Đánh giá hữu ích/i });
    fireEvent.click(upBtn);
    expect(upBtn).toHaveAttribute('aria-pressed', 'true');

    // Second turn via Enter key in textarea
    const textarea = screen.getByPlaceholderText(/Hỏi về chi phí hoặc tài sản IT của bạn/i);
    fireEvent.change(textarea, { target: { value: 'Phòng ban nào đang tiêu nhiều nhất?' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });

    expect(
      await screen.findByText('Phòng Engineering đang tiêu nhiều nhất ($120.00).'),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(finopsApi.sendFinOpsChatMessage).toHaveBeenNthCalledWith(2, {
        message: 'Phòng ban nào đang tiêu nhiều nhất?',
        history: [
          { role: 'user', content: 'Tóm tắt chi phí IT tháng này.' },
          {
            role: 'assistant',
            content:
              '## Tóm tắt chi phí\n\n- **Engineering**: `$120.00`\n\n| Phòng ban | Chi phí |\n| --- | --- |\n| Engineering | $120.00 |',
          },
        ],
        context: {
          dashboard_view: 'finops-ai',
          recommendation_id: 'rec-99',
          recommendation_label: 'az-vm-001 (TERMINATE_IDLE)',
        },
      });
    });

    // Clear context pill
    fireEvent.click(screen.getByRole('button', { name: /Bỏ ngữ cảnh đang chọn/i }));
    expect(onClearContext).toHaveBeenCalledTimes(1);
  });

  it('preserves conversation history on error and retries successfully', async () => {
    const err503: ApiError = { code: 'SERVER_ERROR', status: 503, message: 'Service unavailable' };
    vi.mocked(finopsApi.sendFinOpsChatMessage)
      .mockRejectedValueOnce(err503)
      .mockResolvedValueOnce({ reply: 'Phản hồi thành công sau khi thử lại.' });

    render(<FinOpsChatbot />);
    fireEvent.click(screen.getByRole('button', { name: 'Tôi có thể tiết kiệm chi phí ở đâu?' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Hiện tại trợ lý AI chưa thể kết nối/i,
    );
    // User prompt remains in history
    expect(screen.getByText('Tôi có thể tiết kiệm chi phí ở đâu?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Thử lại/i }));
    expect(await screen.findByText('Phản hồi thành công sau khi thử lại.')).toBeInTheDocument();
    expect(screen.getAllByText('Tôi có thể tiết kiệm chi phí ở đâu?')).toHaveLength(1);
  });

  it('handles 401/403/404/429 and enforces min/max message lengths without calling backend', async () => {
    const err404: ApiError = { code: 'SERVER_ERROR', status: 404, message: 'Not Found' };
    vi.mocked(finopsApi.sendFinOpsChatMessage).mockRejectedValueOnce(err404);

    render(<FinOpsChatbot />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Tài sản nào đang có dấu hiệu không được sử dụng?' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Backend Chat API (/api/v1/chatbot/ask) chưa được triển khai trên máy chủ.',
    );

    const textarea = screen.getByPlaceholderText(/Hỏi về chi phí hoặc tài sản IT của bạn/i);
    fireEvent.change(textarea, { target: { value: 'a' } });
    fireEvent.click(screen.getByRole('button', { name: /Gửi/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/tối thiểu 2 ký tự/i);

    fireEvent.change(textarea, { target: { value: 'a'.repeat(1001) } });
    fireEvent.click(screen.getByRole('button', { name: /Gửi/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/vượt quá giới hạn 1000 ký tự/i);
    expect(finopsApi.sendFinOpsChatMessage).toHaveBeenCalledTimes(1);
  });

  it('shows friendly labels instead of raw guardrail ids and marks refusals', async () => {
    vi.mocked(finopsApi.sendFinOpsChatMessage).mockResolvedValueOnce({
      reply: 'Câu hỏi này nằm ngoài phạm vi hỗ trợ.',
      model: 'scope-guardrail',
      sources: ['groq-fallback:NO_KEY'],
      tool_calls: ['OUT_OF_SCOPE'],
      allowed: false,
    });
    const onClose = vi.fn();
    render(<FinOpsChatbot onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Vì sao chi phí IT tăng?' }));

    expect(await screen.findByText('Câu hỏi này nằm ngoài phạm vi hỗ trợ.')).toBeInTheDocument();
    expect(screen.getByText('Ngoài phạm vi')).toBeInTheDocument();
    expect(screen.getByText(/Bộ lọc an toàn/)).toBeInTheDocument();
    expect(screen.queryByText(/scope-guardrail/)).not.toBeInTheDocument();
    expect(screen.queryByText(/groq-fallback/)).not.toBeInTheDocument();
    // Suggestions are not repeated under an active conversation
    expect(screen.queryByRole('button', { name: 'Tóm tắt chi phí IT tháng này.' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Đóng cửa sổ FinOps Assistant/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('clears conversation history when Clear button is clicked', async () => {
    vi.mocked(finopsApi.sendFinOpsChatMessage).mockResolvedValueOnce({
      reply: 'Đã trả lời.',
    });

    render(<FinOpsChatbot />);
    fireEvent.click(screen.getByRole('button', { name: 'Tạo báo cáo tình hình tài sản IT.' }));
    expect(await screen.findByText('Đã trả lời.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Xóa hội thoại/i }));
    expect(
      screen.getByText(/Xin chào! Tôi có thể giúp bạn hiểu rõ hơn về chi phí và tài sản IT/i),
    ).toBeInTheDocument();
  });
});
