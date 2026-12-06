// SPDX-License-Identifier: Apache-2.0
import Keycloak from 'keycloak-js';
import { envConfig, getMissingEnvKeys } from '../config/env';

const KEYCLOAK_INIT_OPTIONS = {
  pkceMethod: 'S256' as const,
  checkLoginIframe: false,
};

let keycloakInstance: Keycloak | null = null;
let initPromise: Promise<boolean> | null = null;
let refreshPromise: Promise<string | null> | null = null;

function createKeycloakInstance(): Keycloak {
  const missingKeys = getMissingEnvKeys();
  if (missingKeys.length > 0) {
    throw new Error(`Thiếu biến môi trường cấu hình: ${missingKeys.join(', ')}`);
  }

  return new Keycloak({
    url: envConfig.keycloakUrl,
    realm: envConfig.keycloakRealm,
    clientId: envConfig.keycloakClientId,
  });
}

export function getKeycloakInstance(): Keycloak {
  if (!keycloakInstance) {
    keycloakInstance = createKeycloakInstance();
  }

  return keycloakInstance;
}

function replaceKeycloakInstance(): Keycloak {
  refreshPromise = null;
  keycloakInstance = createKeycloakInstance();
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
    try {
      return await getKeycloakInstance().init(KEYCLOAK_INIT_OPTIONS);
    } catch (error: unknown) {
      const alreadyInitialized =
        error instanceof Error && error.message.includes('can only be initialized once');
      if (!alreadyInitialized) {
        initPromise = null;
        throw error;
      }
      // keycloak-js forbids a second init() on the same object. Replace it and continue.
      return await replaceKeycloakInstance().init(KEYCLOAK_INIT_OPTIONS);
    }
  })();

  return initPromise;
}

export async function assertKeycloakReachable(): Promise<void> {
  const wellKnownUrl = `${envConfig.keycloakUrl}/realms/${envConfig.keycloakRealm}/.well-known/openid-configuration`;
  try {
    const response = await fetch(wellKnownUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) {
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
  refreshPromise = null;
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
