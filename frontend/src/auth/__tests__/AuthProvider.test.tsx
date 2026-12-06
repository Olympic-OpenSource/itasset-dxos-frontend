// SPDX-License-Identifier: Apache-2.0
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { envConfig } from '../../config/env';
import { AuthProvider } from '../AuthProvider';
import { __resetKeycloakForTests, initKeycloakOnce } from '../keycloak';
import { ProtectedRoute } from '../ProtectedRoute';
import { useAuth } from '../useAuth';

interface MockKeycloakInstance {
  authenticated: boolean;
  didInitialize: boolean;
  token?: string;
  tokenParsed?: Record<string, unknown>;
  init: ReturnType<typeof vi.fn>;
  login: ReturnType<typeof vi.fn>;
  logout: ReturnType<typeof vi.fn>;
  updateToken: ReturnType<typeof vi.fn>;
  onAuthSuccess?: () => void;
  onAuthRefreshSuccess?: () => void;
  onAuthError?: () => void;
  onAuthRefreshError?: () => void;
  onAuthLogout?: () => void;
  onTokenExpired?: () => void;
}

const mockInstances: MockKeycloakInstance[] = [];
let nextInitResult = false;
let nextInitReject: Error | null = null;

vi.mock('keycloak-js', () => {
  return {
    default: vi.fn().mockImplementation(function MockKeycloak() {
      const instance: MockKeycloakInstance = {
        authenticated: false,
        didInitialize: false,
        token: undefined,
        tokenParsed: undefined,
        init: vi.fn().mockImplementation(async () => {
          if (instance.didInitialize) {
            throw new Error("A 'Keycloak' instance can only be initialized once.");
          }
          instance.didInitialize = true;
          if (nextInitReject) {
            throw nextInitReject;
          }
          instance.authenticated = nextInitResult;
          if (nextInitResult) {
            instance.token = 'mock-access-token';
            instance.tokenParsed = {
              sub: 'user-1',
              preferred_username: 'finops01',
              name: 'FinOps User',
              email: 'finops01@itasset.local',
              realm_access: { roles: ['FinOps'] },
            };
          }
          return nextInitResult;
        }),
        login: vi.fn().mockResolvedValue(undefined),
        logout: vi.fn().mockResolvedValue(undefined),
        updateToken: vi.fn().mockResolvedValue(true),
      };
      mockInstances.push(instance);
      return instance;
    }),
  };
});

function AuthActionsProbe() {
  const { isAuthenticated, user, login, logout, retryInit } = useAuth();
  return (
    <div>
      <span data-testid="auth-user">{isAuthenticated ? user?.username : 'anonymous'}</span>
      <button type="button" onClick={() => void login()}>
        Probe Login
      </button>
      <button type="button" onClick={() => void logout()}>
        Probe Logout
      </button>
      <button type="button" onClick={() => void retryInit()}>
        Probe Reconnect
      </button>
    </div>
  );
}

describe('Keycloak singleton initialization & AuthProvider', () => {
  const originalKeycloakUrl = envConfig.keycloakUrl;
  const originalRealm = envConfig.keycloakRealm;
  const originalClientId = envConfig.keycloakClientId;

  beforeEach(() => {
    __resetKeycloakForTests();
    mockInstances.length = 0;
    nextInitResult = false;
    nextInitReject = null;
    envConfig.keycloakUrl = 'https://schedules-till-packaging-archived.trycloudflare.com';
    envConfig.keycloakRealm = 'itasset-core';
    envConfig.keycloakClientId = 'frontend-web';

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ issuer: 'https://schedules-till-packaging-archived.trycloudflare.com/realms/itasset-core' }),
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    envConfig.keycloakUrl = originalKeycloakUrl;
    envConfig.keycloakRealm = originalRealm;
    envConfig.keycloakClientId = originalClientId;
  });

  it('initializes Keycloak exactly once under React StrictMode double-mount', async () => {
    render(
      <StrictMode>
        <MemoryRouter>
          <AuthProvider>
            <ProtectedRoute>
              <div>App Content</div>
            </ProtectedRoute>
          </AuthProvider>
        </MemoryRouter>
      </StrictMode>,
    );

    expect(
      await screen.findByRole('button', { name: /Đăng nhập qua Keycloak SSO/i }),
    ).toBeInTheDocument();

    expect(mockInstances).toHaveLength(1);
    expect(mockInstances[0].init).toHaveBeenCalledTimes(1);
  });

  it('shares a single in-flight initialization promise across concurrent callers', async () => {
    nextInitResult = true;
    const results = await Promise.all([
      initKeycloakOnce(),
      initKeycloakOnce(),
      initKeycloakOnce(),
    ]);

    expect(results).toEqual([true, true, true]);
    expect(mockInstances).toHaveLength(1);
    expect(mockInstances[0].init).toHaveBeenCalledTimes(1);
  });

  it('does not re-initialize an already-initialized instance when retryInit is clicked repeatedly', async () => {
    nextInitResult = true;

    render(
      <StrictMode>
        <MemoryRouter>
          <AuthProvider>
            <AuthActionsProbe />
          </AuthProvider>
        </MemoryRouter>
      </StrictMode>,
    );

    expect(await screen.findByTestId('auth-user')).toHaveTextContent('finops01');
    expect(mockInstances[0].init).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Probe Reconnect' }));
      fireEvent.click(screen.getByRole('button', { name: 'Probe Reconnect' }));
    });

    await waitFor(() => {
      expect(screen.getByTestId('auth-user')).toHaveTextContent('finops01');
    });
    expect(mockInstances).toHaveLength(1);
    expect(mockInstances[0].init).toHaveBeenCalledTimes(1);
    expect(mockInstances[0].updateToken).toHaveBeenCalled();

    // Verify login & logout still call the singleton instance
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Probe Login' }));
      fireEvent.click(screen.getByRole('button', { name: 'Probe Logout' }));
    });
    expect(mockInstances[0].login).toHaveBeenCalledTimes(1);
    expect(mockInstances[0].logout).toHaveBeenCalledTimes(1);
  });

  it('reports expired Cloudflare Tunnel clearly and recovers cleanly on retry without duplicate init error', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 530 })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ issuer: 'https://schedules-till-packaging-archived.trycloudflare.com/realms/itasset-core' }),
      });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <StrictMode>
        <MemoryRouter>
          <AuthProvider>
            <ProtectedRoute>
              <div>App Content</div>
            </ProtectedRoute>
          </AuthProvider>
        </MemoryRouter>
      </StrictMode>,
    );

    expect(await screen.findByText(/Không thể kết nối Keycloak SSO/i)).toBeInTheDocument();
    expect(screen.getByText(/Cloudflare Tunnel có thể đã hết hạn/i)).toBeInTheDocument();
    expect(screen.queryByText(/can only be initialized once/i)).not.toBeInTheDocument();
    expect(mockInstances[0].init).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Thử kết nối lại/i }));

    expect(
      await screen.findByRole('button', { name: /Đăng nhập qua Keycloak SSO/i }),
    ).toBeInTheDocument();
    expect(mockInstances).toHaveLength(1);
    expect(mockInstances[0].init).toHaveBeenCalledTimes(1);
  });
});
