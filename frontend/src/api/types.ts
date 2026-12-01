// SPDX-License-Identifier: Apache-2.0

export type ApiErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR'
  | 'UNKNOWN';

export interface ApiError {
  code: ApiErrorCode;
  status: number | null;
  message: string;
}

export interface HealthResponse {
  status: string;
  service?: string;
  timestamp?: string;
}
