// SPDX-License-Identifier: Apache-2.0
import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { ensureFreshToken, getKeycloakInstance } from '../auth/keycloak';
import { envConfig } from '../config/env';
import type { ApiError } from './types';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _isPublic?: boolean;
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
  async (error: AxiosError<{ detail?: string; message?: string }>) => {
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

export function normalizeApiError(
  error: AxiosError<{ detail?: string; message?: string }>,
): ApiError {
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
  const serverMessage = data?.detail ?? data?.message;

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

  return {
    code: 'SERVER_ERROR',
    status,
    message: serverMessage ?? `Lỗi hệ thống từ máy chủ (HTTP ${status}).`,
  };
}
