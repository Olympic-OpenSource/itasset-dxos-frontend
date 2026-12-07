// SPDX-License-Identifier: Apache-2.0
import { fetchMetabaseEmbedUrl } from '../api/analytics';
import { apiClient } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import type { ApiError, EmbeddedAnalyticsUrlResponse, MetabaseEmbedResponse } from '../api/types';
import { envConfig, sanitizeHttpUrl } from '../config/env';

export type AnalyticsEmbedSource = 'mock' | 'env' | 'backend' | 'legacy-backend';

export interface ResolvedAnalyticsEmbed {
  iframeUrl: string;
  expiresInSeconds: number | null;
  dashboardId: number | null;
  source: AnalyticsEmbedSource;
}

export interface FetchEmbeddedAnalyticsOptions {
  dashboardId?: number;
  useMock?: boolean;
}

const DEFAULT_EMBED_TTL_SECONDS = 600;
const DEFAULT_DASHBOARD_ID = 1;
const MOCK_EMBED_TOKEN = 'mock-signed-jwt';
const EMBED_HASH_PARAMS = '#bordered=false&titled=true';

function isApiErrorLike(error: unknown): error is ApiError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    'message' in error &&
    'status' in error
  );
}

function shouldFallbackToLegacyEndpoint(error: unknown): boolean {
  if (!isApiErrorLike(error)) {
    return false;
  }
  return error.status === 404 || error.status === 405 || error.status === 501;
}

function normalizeExpirationSeconds(expiresIn: unknown): number {
  if (typeof expiresIn === 'number' && Number.isFinite(expiresIn) && expiresIn > 0) {
    return Math.round(expiresIn);
  }
  return DEFAULT_EMBED_TTL_SECONDS;
}

function computeSecondsUntilIso(expiresAt?: string): number {
  if (!expiresAt) {
    return DEFAULT_EMBED_TTL_SECONDS;
  }
  const timestamp = Date.parse(expiresAt);
  if (!Number.isFinite(timestamp)) {
    return DEFAULT_EMBED_TTL_SECONDS;
  }
  const diffSeconds = Math.round((timestamp - Date.now()) / 1000);
  return diffSeconds > 0 ? diffSeconds : DEFAULT_EMBED_TTL_SECONDS;
}

export function buildMockEmbeddedAnalyticsResponse(
  dashboardId = DEFAULT_DASHBOARD_ID,
): EmbeddedAnalyticsUrlResponse {
  const configuredUrl = sanitizeHttpUrl(envConfig.metabaseDashboardUrl);
  if (configuredUrl) {
    return {
      iframe_url: configuredUrl,
      expires_in: DEFAULT_EMBED_TTL_SECONDS,
      dashboard_id: dashboardId,
    };
  }

  const baseUrl = sanitizeHttpUrl(envConfig.metabaseBaseUrl) || 'http://localhost:3002';
  return {
    iframe_url: `${baseUrl}/embed/dashboard/${MOCK_EMBED_TOKEN}${EMBED_HASH_PARAMS}`,
    expires_in: DEFAULT_EMBED_TTL_SECONDS,
    dashboard_id: dashboardId,
  };
}

function mapContractResponse(
  payload: EmbeddedAnalyticsUrlResponse | null | undefined,
  source: AnalyticsEmbedSource,
  fallbackDashboardId?: number,
): ResolvedAnalyticsEmbed | null {
  const safeUrl = sanitizeHttpUrl(payload?.iframe_url ?? '');
  if (!safeUrl) {
    return null;
  }

  return {
    iframeUrl: safeUrl,
    expiresInSeconds: normalizeExpirationSeconds(payload?.expires_in),
    dashboardId:
      typeof payload?.dashboard_id === 'number'
        ? payload.dashboard_id
        : (fallbackDashboardId ?? DEFAULT_DASHBOARD_ID),
    source,
  };
}

function mapLegacyResponse(
  payload: MetabaseEmbedResponse | null | undefined,
  fallbackDashboardId?: number,
): ResolvedAnalyticsEmbed | null {
  const safeUrl = sanitizeHttpUrl(payload?.embed_url ?? '');
  if (!safeUrl) {
    return null;
  }

  return {
    iframeUrl: safeUrl,
    expiresInSeconds: computeSecondsUntilIso(payload?.expires_at),
    dashboardId:
      typeof payload?.dashboard_id === 'number'
        ? payload.dashboard_id
        : (fallbackDashboardId ?? DEFAULT_DASHBOARD_ID),
    source: 'legacy-backend',
  };
}

/**
 * Resolves the signed Metabase BI embed URL for /analytics following the v1.1 API contract:
 * 1) Mock mode (VITE_ANALYTICS_EMBED_MOCK=true) for parallel Frontend development without Backend
 * 2) Static fallback URL configured via VITE_METABASE_DASHBOARD_URL
 * 3) Live Backend endpoint GET /api/v1/analytics/embedded-url (falling back on 404 to legacy /analytics/metabase/embed)
 */
export async function fetchEmbeddedAnalyticsUrl(
  options: FetchEmbeddedAnalyticsOptions = {},
): Promise<ResolvedAnalyticsEmbed | null> {
  const useMock = options.useMock ?? envConfig.analyticsEmbedMock;
  if (useMock) {
    const mockPayload = buildMockEmbeddedAnalyticsResponse(options.dashboardId);
    return mapContractResponse(mockPayload, 'mock', options.dashboardId);
  }

  const configuredUrl = sanitizeHttpUrl(envConfig.metabaseDashboardUrl);
  if (configuredUrl) {
    return {
      iframeUrl: configuredUrl,
      expiresInSeconds: null,
      dashboardId: options.dashboardId ?? DEFAULT_DASHBOARD_ID,
      source: 'env',
    };
  }

  try {
    const response = await apiClient.get<EmbeddedAnalyticsUrlResponse>(
      API_ENDPOINTS.ANALYTICS_EMBEDDED_URL,
      options.dashboardId ? { params: { dashboard_id: options.dashboardId } } : undefined,
    );
    return mapContractResponse(response.data, 'backend', options.dashboardId);
  } catch (error) {
    if (!shouldFallbackToLegacyEndpoint(error)) {
      throw error;
    }
    const legacy = await fetchMetabaseEmbedUrl(options.dashboardId);
    return mapLegacyResponse(legacy, options.dashboardId);
  }
}
