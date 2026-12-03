// SPDX-License-Identifier: Apache-2.0
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as analyticsApi from '../../../api/analytics';
import type { ApiError } from '../../../api/types';
import { envConfig, sanitizeHttpUrl } from '../../../config/env';
import { AnalyticsPage } from '../AnalyticsPage';

vi.mock('../../../api/analytics', () => ({
  fetchAnalyticsAssets: vi.fn(),
  fetchAnalyticsUsers: vi.fn(),
  fetchAnalyticsFinOpsRecommendations: vi.fn(),
}));

describe('AnalyticsPage (Day 3 Metabase & Cost Analytics)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    envConfig.metabaseBaseUrl = 'http://localhost:3002';
    envConfig.metabaseDashboardUrl = '';
  });

  it('renders department costs by currency, shadow IT breakdown, and unconfirmed actual savings honestly', async () => {
    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockResolvedValueOnce([
      {
        id: 'a1',
        asset_tag: 'az-vm-001',
        name: 'Azure VM 001',
        asset_type: 'CLOUD_VM',
        status: 'PROVISIONED',
        department_id: 'd1',
        assigned_to: 'u1',
        monthly_cost: 120.5,
        currency: 'USD',
      },
      {
        id: 'a2',
        asset_tag: 'az-vm-021',
        name: 'Azure VM 021',
        asset_type: 'CLOUD_VM',
        status: 'ORPHANED',
        department_id: 'd2',
        assigned_to: 'u2',
        monthly_cost: 80,
        currency: 'USD',
      },
      {
        id: 'a3',
        asset_tag: 'SAAS-FIGMA-01',
        name: 'Figma Enterprise',
        asset_type: 'SAAS_LICENSE',
        status: 'PROVISIONED',
        department_id: 'd2',
        assigned_to: null,
        monthly_cost: 45,
        currency: 'USD',
      },
      {
        id: 'a4',
        asset_tag: 'az-vm-revoked',
        name: 'Revoked VM',
        asset_type: 'CLOUD_VM',
        status: 'REVOKED',
        department_id: 'd1',
        assigned_to: 'u1',
        monthly_cost: 500,
        currency: 'USD',
      },
    ]);

    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([
      {
        id: 'u1',
        username: 'staff01',
        role: 'Staff',
        department_id: 'd1',
        department_name: 'Engineering',
        is_active: true,
      },
      {
        id: 'u2',
        username: 'staff_offboard_01',
        role: 'Staff',
        department_id: 'd2',
        department_name: 'Marketing',
        is_active: false,
      },
    ]);

    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: true,
      total_savings_usd: 80,
      items: [
        {
          id: 'r1',
          asset_id: 'a2',
          recommendation_type: 'RECLAIM_ORPHANED',
          current_monthly_cost: 80,
          estimated_monthly_savings: 80,
          rationale: 'Orphaned asset',
          status: 'OPEN',
        },
      ],
    });

    render(<AnalyticsPage />);

    // Revoked VM ($500) must be excluded: 120.5 + 80 + 45 = $245.50 USD
    expect(await screen.findByText('$245.50 USD')).toBeInTheDocument();
    expect(screen.getByText(/TrĂªn 3 tĂ i sáº£n Ä‘ang theo dĂµi/i)).toBeInTheDocument();

    // Department breakdown
    expect(screen.getAllByText('Engineering').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Marketing').length).toBeGreaterThan(0);

    // Anomalies: 2 assets ($125.00 USD)
    expect(screen.getByText('2 tĂ i sáº£n')).toBeInTheDocument();
    expect(screen.getByText('Orphaned (Offboarded owner)')).toBeInTheDocument();
    expect(screen.getByText('Unassigned (Shadow IT)')).toBeInTheDocument();

    // Projected vs Actual: OPEN=$80, EXECUTED=0 -> honest unconfirmed message
    expect(screen.getByText(/Dá»± kiáº¿n: \$80\.00 USD \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText(/ChÆ°a cĂ³ dá»¯ liá»‡u tiáº¿t kiá»‡m thá»±c táº¿ xĂ¡c nháº­n/i)).toBeInTheDocument();

    // Safe Metabase fallback (no public dashboard bypass)
    expect(screen.getByText(/ChÆ°a báº­t nhĂºng iframe Metabase/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Má»Ÿ Metabase trong tab riĂªng/i })).toHaveAttribute(
      'href',
      'http://localhost:3002',
    );
  });

  it('shows empty state when backend returns zero active assets', async () => {
    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: false,
      total_savings_usd: 0,
      items: [],
    });

    render(<AnalyticsPage />);

    expect(
      await screen.findByText(/ChÆ°a cĂ³ tĂ i sáº£n Cloud\/SaaS Ä‘ang hoáº¡t Ä‘á»™ng trong há»‡ thá»‘ng/i),
    ).toBeInTheDocument();
  });

  it('shows error alert and supports retry when Backend /assets fails', async () => {
    const err: ApiError = {
      code: 'NETWORK_ERROR',
      status: null,
      message: 'KhĂ´ng thá»ƒ káº¿t ná»‘i tá»›i API Gateway (APISIX).',
    };
    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockRejectedValueOnce(err);
    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: false,
      total_savings_usd: 0,
      items: [],
    });

    render(<AnalyticsPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'ChÆ°a thá»ƒ táº£i dá»¯ liá»‡u phĂ¢n tĂ­ch tá»« Backend: KhĂ´ng thá»ƒ káº¿t ná»‘i tá»›i API Gateway (APISIX).',
    );

    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: false,
      total_savings_usd: 0,
      items: [],
    });

    fireEvent.click(screen.getByRole('button', { name: /Thá»­ láº¡i/i }));
    await waitFor(() => {
      expect(
        screen.getByText(/ChÆ°a cĂ³ tĂ i sáº£n Cloud\/SaaS Ä‘ang hoáº¡t Ä‘á»™ng trong há»‡ thá»‘ng/i),
      ).toBeInTheDocument();
    });
  });

  it('renders Metabase iframe and handles load, error, and retry when embed URL is configured', async () => {
    envConfig.metabaseDashboardUrl = 'http://localhost:3002/embed/dashboard/signed-token';
    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: false,
      total_savings_usd: 0,
      items: [],
    });

    render(<AnalyticsPage />);

    const iframe = await screen.findByTitle('ITAsset & FinOps â€” Cost Analytics');
    expect(iframe).toHaveAttribute('src', 'http://localhost:3002/embed/dashboard/signed-token');
    expect(screen.getByText(/Äang táº£i báº£ng Ä‘iá»u khiá»ƒn Metabase/i)).toBeInTheDocument();

    fireEvent.load(iframe);
    expect(screen.queryByText(/Äang táº£i báº£ng Ä‘iá»u khiá»ƒn Metabase/i)).not.toBeInTheDocument();

    vi.mocked(analyticsApi.fetchAnalyticsAssets).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsUsers).mockResolvedValueOnce([]);
    vi.mocked(analyticsApi.fetchAnalyticsFinOpsRecommendations).mockResolvedValueOnce({
      online: false,
      total_savings_usd: 0,
      items: [],
    });

    fireEvent.click(screen.getByRole('button', { name: /LĂ m má»›i/i }));
    expect(await screen.findByText(/Äang táº£i báº£ng Ä‘iá»u khiá»ƒn Metabase/i)).toBeInTheDocument();
  });

  it('rejects unsafe non-http(s) URLs in sanitizeHttpUrl', () => {
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeHttpUrl('http://localhost:3002/')).toBe('http://localhost:3002');
    expect(sanitizeHttpUrl('https://bi.example.org/embed/dashboard/abc')).toBe(
      'https://bi.example.org/embed/dashboard/abc',
    );
  });
});
