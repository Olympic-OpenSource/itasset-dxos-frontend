// SPDX-License-Identifier: Apache-2.0
import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { ensureFreshToken, getKeycloakInstance } from '../auth/keycloak';
import { envConfig } from '../config/env';
import type { ApiError } from './types';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _isPublic?: boolean;
}

interface FastApiValidationItem {
  loc?: Array<string | number>;
  msg?: string;
}

export interface BackendErrorPayload {
  detail?: string | FastApiValidationItem[] | Record<string, unknown>;
  message?: string;
  reason?: string;
}

export const apiClient = axios.create({
  baseURL: envConfig.apiBaseUrl,
  timeout: 15_000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(
  async (config: RetryableRequestConfig) => {
    const isPublic = config.headers?.['X-Public-Endpoint'] === 'true' || config._isPublic === true;
    if (config.headers && 'X-Public-Endpoint' in config.headers) {
      delete config.headers['X-Public-Endpoint'];
    }

    if (isPublic) {
      return config;
    }

    const token = await ensureFreshToken(30);
    if (!token) {
      const error: ApiError = {
        code: 'UNAUTHENTICATED',
        status: 401,
        message: 'Phiên đăng nhập chưa được xác thực. Vui lòng đăng nhập qua Keycloak.',
      };
      return Promise.reject(error);
    }

    config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error: unknown) => Promise.reject(error),
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<BackendErrorPayload>) => {
    const originalConfig = error.config as RetryableRequestConfig | undefined;

    if (error.response?.status === 401 && originalConfig && !originalConfig._retry) {
      originalConfig._retry = true;
      try {
        const refreshedToken = await ensureFreshToken(0);
        if (refreshedToken) {
          originalConfig.headers.Authorization = `Bearer ${refreshedToken}`;
          return apiClient(originalConfig);
        }
      } catch {
        const kc = getKeycloakInstance();
        if (kc.authenticated) {
          await kc.login({ redirectUri: window.location.href });
        }
      }
    }

    const mappedError = normalizeApiError(error);
    return Promise.reject(mappedError);
  },
);

function extractValidationDetails(data?: BackendErrorPayload): string[] {
  if (!data) {
    return [];
  }

  if (typeof data.detail === 'string' && data.detail.trim().length > 0) {
    return [data.detail.trim()];
  }

  if (data.detail && typeof data.detail === 'object' && !Array.isArray(data.detail)) {
    const detailMessage = data.detail.message;
    if (typeof detailMessage === 'string' && detailMessage.trim().length > 0) {
      return [detailMessage.trim()];
    }
  }

  if (Array.isArray(data.detail)) {
    const messages = data.detail
      .map((item) => {
        if (!item || typeof item.msg !== 'string') {
          return '';
        }
        const field =
          Array.isArray(item.loc) && item.loc.length > 0
            ? String(item.loc[item.loc.length - 1])
            : '';
        return field && field !== 'body' ? `${field}: ${item.msg}` : item.msg;
      })
      .filter((msg) => msg.length > 0);
    if (messages.length > 0) {
      return messages;
    }
  }

  const fallback = data.reason ?? data.message;
  if (typeof fallback === 'string' && fallback.trim().length > 0) {
    return [fallback.trim()];
  }

  return [];
}

export function normalizeApiError(error: AxiosError<BackendErrorPayload>): ApiError {
  if (error.code === 'ECONNABORTED') {
    return {
      code: 'TIMEOUT',
      status: null,
      message: 'Yêu cầu tới API Gateway quá thời gian chờ. Vui lòng thử lại.',
    };
  }

  if (!error.response) {
    return {
      code: 'NETWORK_ERROR',
      status: null,
      message: 'Không thể kết nối tới API Gateway (APISIX). Vui lòng kiểm tra kết nối mạng.',
    };
  }

  const { status, data } = error.response;
  const details = extractValidationDetails(data);
  const serverMessage = details[0] ?? (typeof data?.message === 'string' ? data.message : undefined);

  if (status === 401) {
    return {
      code: 'UNAUTHENTICATED',
      status,
      message: serverMessage ?? 'Phiên xác thực không hợp lệ hoặc đã hết hạn.',
    };
  }

  if (status === 403) {
    return {
      code: 'FORBIDDEN',
      status,
      message: serverMessage ?? 'Bạn không có quyền thực hiện thao tác này.',
    };
  }

  if (status === 422) {
    const rawDetail =
      data && typeof data === 'object' && 'detail' in data
        ? data.detail
        : data instanceof Blob
          ? data
          : undefined;
    return {
      code: 'VALIDATION_ERROR',
      status,
      message:
        details.length > 0
          ? details.join(' | ')
          : 'Yêu cầu vi phạm ràng buộc kiểm tra (HTTP 422).',
      details,
      rawDetail,
      payload: data,
    };
  }

  if (status === 429) {
    return {
      code: 'SERVER_ERROR',
      status,
      message:
        serverMessage ??
        'Hệ thống đang giới hạn tần suất truy cập (HTTP 429). Vui lòng đợi giây lát rồi thử lại.',
    };
  }

  return {
    code: 'SERVER_ERROR',
    status,
    message: serverMessage ?? `Lỗi hệ thống từ máy chủ (HTTP ${status}).`,
  };
}
