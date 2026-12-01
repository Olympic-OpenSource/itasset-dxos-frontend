// SPDX-License-Identifier: Apache-2.0
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { KeycloakTokenParsed } from 'keycloak-js';
import { envConfig } from '../config/env';
import type { AppRole, AuthContextValue, UserProfile } from '../types/auth';
import {
  assertKeycloakReachable,
  ensureFreshToken,
  getKeycloakInstance,
  initKeycloakOnce,
  resetKeycloakInit,
} from './keycloak';
import { extractRolesFromToken } from './permissions';

const AuthContext = createContext<AuthContextValue | null>(null);

function mapTokenToUser(tokenParsed: KeycloakTokenParsed | undefined): UserProfile | null {
  if (!tokenParsed) {
    return null;
  }

  const username =
    typeof tokenParsed.preferred_username === 'string'
      ? tokenParsed.preferred_username
      : 'unknown';
  const fullName =
    typeof tokenParsed.name === 'string' && tokenParsed.name.trim().length > 0
      ? tokenParsed.name
      : username;
  const email = typeof tokenParsed.email === 'string' ? tokenParsed.email : '';
  const id = typeof tokenParsed.sub === 'string' ? tokenParsed.sub : username;

  return { id, username, fullName, email };
}

function formatKeycloakError(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return 'Không thể kết nối tới máy chủ xác thực Keycloak. Vui lòng kiểm tra dịch vụ Core và thử lại.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncAuthState = useCallback(() => {
    const kc = getKeycloakInstance();
    const authenticated = Boolean(kc.authenticated);
    setIsAuthenticated(authenticated);

    if (authenticated) {
      setUser(mapTokenToUser(kc.tokenParsed));
      setRoles(extractRolesFromToken(kc.tokenParsed, envConfig.keycloakClientId));
    } else {
      setUser(null);
      setRoles([]);
    }
  }, []);

  const initialize = useCallback(async () => {
    setIsLoading(true);
    setAuthError(null);

    try {
      await initKeycloakOnce();
      const kc = getKeycloakInstance();

      kc.onAuthSuccess = () => {
        syncAuthState();
      };
      kc.onAuthRefreshSuccess = () => {
        syncAuthState();
      };
      kc.onAuthLogout = () => {
        setIsAuthenticated(false);
        setUser(null);
        setRoles([]);
      };
      kc.onTokenExpired = () => {
        void ensureFreshToken(30).catch(() => {
          setIsAuthenticated(false);
          setUser(null);
          setRoles([]);
          setAuthError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
        });
      };

      syncAuthState();
    } catch (error: unknown) {
      setIsAuthenticated(false);
      setUser(null);
      setRoles([]);
      setAuthError(formatKeycloakError(error));
    } finally {
      setIsLoading(false);
    }
  }, [syncAuthState]);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const login = useCallback(async () => {
    setAuthError(null);
    try {
      await assertKeycloakReachable();
      const kc = getKeycloakInstance();
      await kc.login({
        redirectUri: window.location.href,
      });
    } catch (error: unknown) {
      setAuthError(formatKeycloakError(error));
    }
  }, []);

  const logout = useCallback(async () => {
    const kc = getKeycloakInstance();
    await kc.logout({
      redirectUri: window.location.origin,
    });
  }, []);

  const retryInit = useCallback(async () => {
    resetKeycloakInit();
    await initialize();
  }, [initialize]);

  const getAccessToken = useCallback(async () => {
    try {
      return await ensureFreshToken(30);
    } catch {
      return null;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated,
      isLoading,
      user,
      roles,
      authError,
      login,
      logout,
      retryInit,
      getAccessToken,
    }),
    [isAuthenticated, isLoading, user, roles, authError, login, logout, retryInit, getAccessToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth phải được sử dụng bên trong AuthProvider');
  }
  return context;
}
