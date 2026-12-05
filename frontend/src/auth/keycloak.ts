// SPDX-License-Identifier: Apache-2.0
import Keycloak from 'keycloak-js';
import { envConfig, getMissingEnvKeys } from '../config/env';

let keycloakInstance: Keycloak | null = null;
let initPromise: Promise<boolean> | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function getKeycloakInstance(): Keycloak {
  if (!keycloakInstance) {
    const missingKeys = getMissingEnvKeys();
    if (missingKeys.length > 0) {
      throw new Error(`Thiếu biến môi trường cấu hình: ${missingKeys.join(', ')}`);
    }

    keycloakInstance = new Keycloak({
      url: envConfig.keycloakUrl,
      realm: envConfig.keycloakRealm,
      clientId: envConfig.keycloakClientId,
    });
  }

  return keycloakInstance;
}

/**
 * Initializes Keycloak once using Public Client + Authorization Code Flow with PKCE S256.
 * Guarded by a module-level promise to prevent duplicate initialization in React StrictMode.
 * Avoids forced top-level redirect on initial load so the Login page renders cleanly.
 */
export function initKeycloakOnce(): Promise<boolean> {
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const kc = getKeycloakInstance();
    const authenticated = await kc.init({
      pkceMethod: 'S256',
      checkLoginIframe: false,
    });
    return authenticated;
  })().catch((error: unknown) => {
    initPromise = null;
    keycloakInstance = null;
    throw error;
  });

  return initPromise;
}

export async function assertKeycloakReachable(): Promise<void> {
  const wellKnownUrl = `${envConfig.keycloakUrl}/realms/${envConfig.keycloakRealm}/.well-known/openid-configuration`;
  try {
    // Use no-cors so browser CORS on Keycloak's discovery endpoint does not block kc.login() redirect,
    // while genuine network failures / connection refused still reject and trigger the error screen.
    const response = await fetch(wellKnownUrl, {
      method: 'GET',
      mode: 'no-cors',
      signal: AbortSignal.timeout(3000),
    });
    if (response.type !== 'opaque' && !response.ok) {
      throw new Error(`Keycloak trả về HTTP ${response.status}`);
    }
  } catch {
    throw new Error(
      `Không thể kết nối tới Keycloak tại ${envConfig.keycloakUrl} (Realm: ${envConfig.keycloakRealm}). Vui lòng kiểm tra dịch vụ Core.`,
    );
  }
}

export function resetKeycloakInit(): void {
  initPromise = null;
  keycloakInstance = null;
}

/**
 * Ensures a valid in-memory access token, refreshing with a single-flight lock
 * when the token expires within minValiditySeconds.
 */
export async function ensureFreshToken(minValiditySeconds = 30): Promise<string | null> {
  const kc = getKeycloakInstance();
  if (!kc.authenticated) {
    return null;
  }

  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    await kc.updateToken(minValiditySeconds);
    return kc.token ?? null;
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}
