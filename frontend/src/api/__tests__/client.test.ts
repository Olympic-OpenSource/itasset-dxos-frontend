// SPDX-License-Identifier: Apache-2.0
import { AxiosError, type AxiosResponse } from 'axios';
import { describe, expect, it } from 'vitest';
import { normalizeApiError } from '../client';

function makeAxiosError(status?: number, code?: string, detail?: string): AxiosError<{ detail?: string }> {
  const err = new AxiosError<{ detail?: string }>('Request failed', code);
  if (status !== undefined) {
    err.response = {
      status,
      statusText: 'Error',
      headers: {},
      config: {} as AxiosResponse['config'],
      data: detail ? { detail } : {},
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
    const result = normalizeApiError(makeAxiosError(403, undefined, 'Insufficient role'));
    expect(result.code).toBe('FORBIDDEN');
    expect(result.status).toBe(403);
    expect(result.message).toBe('Insufficient role');
  });

  it('maps HTTP 500/503 to SERVER_ERROR', () => {
    const result = normalizeApiError(makeAxiosError(503));
    expect(result.code).toBe('SERVER_ERROR');
    expect(result.status).toBe(503);
  });
});
