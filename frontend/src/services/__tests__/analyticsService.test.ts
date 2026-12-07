// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as analyticsApi from '../../api/analytics';
import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../api/endpoints';
import type { ApiError } from '../../api/types';
import { envConfig } from '../../config/env';
import {
  buildMockEmbeddedAnalyticsResponse,
  fetchEmbeddedAnalyticsUrl,
} from '../analyticsService';

vi.mock('../../api/client', () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

vi.mock('../../api/analytics', () => ({
  fetchMetabaseEmbedUrl: vi.fn(),
}));

describe('analyticsService (v1.1 Metabase Signed Embed Contract)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    envConfig.analyticsEmbedMock = false;
    envConfig.metabaseDashboardUrl = '';
    envConfig.metabaseBaseUrl = 'http://localhost:3002';
  });

  it('returns mock API contract payload when VITE_ANALYTICS_EMBED_MOCK is enabled', async () => {
    envConfig.analyticsEmbedMock = true;

    const payload = buildMockEmbeddedAnalyticsResponse(2);
    expect(payload.iframe_url).toBe(
      'http://localhost:3002/embed/dashboard/mock-signed-jwt#bordered=false&titled=true',
    );
    expect(payload.expires_in).toBe(600);
    expect(payload.dashboard_id).toBe(2);

    const resolved = await fetchEmbeddedAnalyticsUrl({ dashboardId: 2 });
    expect(resolved).toEqual({
      iframeUrl: 'http://localhost:3002/embed/dashboard/mock-signed-jwt#bordered=false&titled=true',
      expiresInSeconds: 600,
      dashboardId: 2,
      source: 'mock',
    });
    expect(apiClient.get).not.toHaveBeenCalled();
  });

  it('returns configured VITE_METABASE_DASHBOARD_URL without calling backend', async () => {
    envConfig.metabaseDashboardUrl = 'https://bi.example.org/embed/dashboard/static-signed';

    const resolved = await fetchEmbeddedAnalyticsUrl();
    expect(resolved).toEqual({
      iframeUrl: 'https://bi.example.org/embed/dashboard/static-signed',
      expiresInSeconds: null,
      dashboardId: 1,
      source: 'env',
    });
    expect(apiClient.get).not.toHaveBeenCalled();
  });

  it.each([4, 'Xq3Lk9uVnB2wP0aR7sT1y'])(
    'preserves the server-selected dashboard ID %s without sending a dashboard selector',
    async (dashboardId) => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: {
          iframe_url: 'https://bi.dxos.local/embed/dashboard/jwt-123#bordered=false&titled=true',
          expires_in: 600,
          dashboard_id: dashboardId,
        },
      });

      const resolved = await fetchEmbeddedAnalyticsUrl({ dashboardId: 42 });
      expect(apiClient.get).toHaveBeenCalledWith(API_ENDPOINTS.ANALYTICS_EMBEDDED_URL);
      expect(resolved).toEqual({
        iframeUrl: 'https://bi.dxos.local/embed/dashboard/jwt-123#bordered=false&titled=true',
        expiresInSeconds: 600,
        dashboardId,
        source: 'backend',
      });
    },
  );

  it('falls back to legacy /analytics/metabase/embed when /analytics/embedded-url returns 404', async () => {
    const notFoundErr: ApiError = {
      code: 'UNKNOWN',
      status: 404,
      message: 'Not Found',
    };
    vi.mocked(apiClient.get).mockRejectedValueOnce(notFoundErr);
    vi.mocked(analyticsApi.fetchMetabaseEmbedUrl).mockResolvedValueOnce({
      embed_url: 'http://localhost:3002/embed/dashboard/legacy-jwt',
      expires_at: new Date(Date.now() + 600_000).toISOString(),
      dashboard_id: 1,
    });

    const resolved = await fetchEmbeddedAnalyticsUrl();
    expect(analyticsApi.fetchMetabaseEmbedUrl).toHaveBeenCalledTimes(1);
    expect(resolved?.source).toBe('legacy-backend');
    expect(resolved?.iframeUrl).toBe('http://localhost:3002/embed/dashboard/legacy-jwt');
    expect(resolved?.expiresInSeconds).toBeGreaterThan(500);
  });

  it('propagates 401 and 500 errors cleanly instead of silently swallowing auth failures', async () => {
    const unauthorizedErr: ApiError = {
      code: 'UNAUTHENTICATED',
      status: 401,
      message: 'Phiên xác thực không hợp lệ hoặc đã hết hạn.',
    };
    vi.mocked(apiClient.get).mockRejectedValueOnce(unauthorizedErr);

    await expect(fetchEmbeddedAnalyticsUrl()).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
      status: 401,
    });
    expect(analyticsApi.fetchMetabaseEmbedUrl).not.toHaveBeenCalled();

    const serverErr: ApiError = {
      code: 'SERVER_ERROR',
      status: 500,
      message: 'Metabase signing key missing.',
    };
    vi.mocked(apiClient.get).mockRejectedValueOnce(serverErr);

    await expect(fetchEmbeddedAnalyticsUrl()).rejects.toMatchObject({
      code: 'SERVER_ERROR',
      status: 500,
    });
  });
});
