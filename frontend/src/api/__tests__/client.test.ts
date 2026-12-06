// SPDX-License-Identifier: Apache-2.0
import { AxiosError, type AxiosResponse } from 'axios';
import { describe, expect, it } from 'vitest';
import { normalizeApiError, type BackendErrorPayload } from '../client';

function makeAxiosError(
  status?: number,
  code?: string,
  data?: BackendErrorPayload,
): AxiosError<BackendErrorPayload> {
  const err = new AxiosError<BackendErrorPayload>('Request failed', code);
  if (status !== undefined) {
    err.response = {
      status,
      statusText: 'Error',
      headers: {},
      config: {} as AxiosResponse['config'],
      data: data ?? {},
    };
  }
  return err;
}

describe('normalizeApiError', () => {
  it('maps ECONNABORTED to TIMEOUT', () => {
    const result = normalizeApiError(makeAxiosError(undefined, 'ECONNABORTED'));
    expect(result.code).toBe('TIMEOUT');
    expect(result.status).toBeNull();
  });

  it('maps missing response to NETWORK_ERROR', () => {
    const result = normalizeApiError(makeAxiosError(undefined, 'ERR_NETWORK'));
    expect(result.code).toBe('NETWORK_ERROR');
    expect(result.status).toBeNull();
  });

  it('maps HTTP 401 to UNAUTHENTICATED', () => {
    const result = normalizeApiError(makeAxiosError(401));
    expect(result.code).toBe('UNAUTHENTICATED');
    expect(result.status).toBe(401);
  });

  it('maps HTTP 403 to FORBIDDEN', () => {
    const result = normalizeApiError(makeAxiosError(403, undefined, { detail: 'Insufficient role' }));
    expect(result.code).toBe('FORBIDDEN');
    expect(result.status).toBe(403);
    expect(result.message).toBe('Insufficient role');
  });

  it('maps HTTP 422 with string detail to VALIDATION_ERROR', () => {
    const result = normalizeApiError(
      makeAxiosError(422, undefined, { detail: 'Vượt hạn mức CPU tối đa (0.5 vCPU) và TTL tối đa (14 ngày)' }),
    );
    expect(result.code).toBe('VALIDATION_ERROR');
    expect(result.status).toBe(422);
    expect(result.details).toEqual(['Vượt hạn mức CPU tối đa (0.5 vCPU) và TTL tối đa (14 ngày)']);
  });

  it('maps HTTP 422 with FastAPI array detail to VALIDATION_ERROR', () => {
    const result = normalizeApiError(
      makeAxiosError(422, undefined, {
        detail: [
          { loc: ['body', 'ttl_days'], msg: 'must be <= 14' },
          { loc: ['body', 'specs', 'cpu'], msg: 'exceeds quota' },
        ],
      }),
    );
    expect(result.code).toBe('VALIDATION_ERROR');
    expect(result.status).toBe(422);
    expect(result.details).toEqual(['ttl_days: must be <= 14', 'cpu: exceeds quota']);
  });

  it('maps HTTP 422 with reason field to VALIDATION_ERROR', () => {
    const result = normalizeApiError(
      makeAxiosError(422, undefined, { reason: 'Vượt ngân sách phòng ban' }),
    );
    expect(result.code).toBe('VALIDATION_ERROR');
    expect(result.details).toEqual(['Vượt ngân sách phòng ban']);
  });

  it('maps HTTP 429 to user-friendly rate limit message', () => {
    const result = normalizeApiError(makeAxiosError(429));
    expect(result.code).toBe('SERVER_ERROR');
    expect(result.status).toBe(429);
    expect(result.message).toMatch(/429/);
  });

  it('maps HTTP 500/503 to SERVER_ERROR', () => {
    const result = normalizeApiError(makeAxiosError(503));
    expect(result.code).toBe('SERVER_ERROR');
    expect(result.status).toBe(503);
  });
});
