// SPDX-License-Identifier: Apache-2.0
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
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
  reconnectKeycloak,
} from './keycloak';
import { extractRolesFromToken } from './permissions';
import { AuthContext } from './useAuth';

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
  const mountedRef = useRef(true);

  const syncAuthState = useCallback(() => {
    if (!mountedRef.current) {
      return;
    }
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

  const bindKeycloakListeners = useCallback(() => {
    const kc = getKeycloakInstance();

    kc.onAuthSuccess = () => {
      syncAuthState();
    };
    kc.onAuthRefreshSuccess = () => {
      syncAuthState();
    };
    kc.onAuthError = () => {
      if (!mountedRef.current) return;
      setIsAuthenticated(false);
      setUser(null);
      setRoles([]);
      setAuthError('Xác thực Keycloak thất bại. Vui lòng thử đăng nhập lại.');
    };
    kc.onAuthRefreshError = () => {
      if (!mountedRef.current) return;
      setIsAuthenticated(false);
      setUser(null);
      setRoles([]);
      setAuthError('Phiên đăng nhập đã hết hạn và không thể làm mới token. Vui lòng đăng nhập lại.');
    };
    kc.onAuthLogout = () => {
      if (!mountedRef.current) return;
      setIsAuthenticated(false);
      setUser(null);
      setRoles([]);
    };
    kc.onTokenExpired = () => {
      void ensureFreshToken(30).catch(() => {
        if (!mountedRef.current) return;
        setIsAuthenticated(false);
        setUser(null);
        setRoles([]);
        setAuthError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
      });
    };
  }, [syncAuthState]);

  const runInitialization = useCallback(async () => {
    try {
      await initKeycloakOnce();
      if (!mountedRef.current) {
        return;
      }
      bindKeycloakListeners();
      syncAuthState();
    } catch (error: unknown) {
      if (!mountedRef.current) {
        return;
      }
      setIsAuthenticated(false);
      setUser(null);
      setRoles([]);
      setAuthError(formatKeycloakError(error));
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [bindKeycloakListeners, syncAuthState]);

  useEffect(() => {
    mountedRef.current = true;
    void runInitialization();
    return () => {
      mountedRef.current = false;
    };
  }, [runInitialization]);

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
    setIsLoading(true);
    setAuthError(null);
    try {
      await reconnectKeycloak();
      if (!mountedRef.current) {
        return;
      }
      bindKeycloakListeners();
      syncAuthState();
    } catch (error: unknown) {
      if (!mountedRef.current) {
        return;
      }
      setIsAuthenticated(false);
      setUser(null);
      setRoles([]);
      setAuthError(formatKeycloakError(error));
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [bindKeycloakListeners, syncAuthState]);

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
