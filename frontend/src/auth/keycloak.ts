// SPDX-License-Identifier: Apache-2.0
import Keycloak from 'keycloak-js';
import { envConfig, getMissingEnvKeys } from '../config/env';

const KEYCLOAK_INIT_OPTIONS = {
  pkceMethod: 'S256' as const,
  checkLoginIframe: false,
};

let keycloakInstance: Keycloak | null = null;
let initPromise: Promise<boolean> | null = null;
let initCompleted = false;
let refreshPromise: Promise<string | null> | null = null;

function isCloudflareTunnelUrl(url: string): boolean {
  return url.toLowerCase().includes('trycloudflare.com');
}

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

export function isKeycloakInitialized(): boolean {
  return Boolean(initCompleted || keycloakInstance?.didInitialize);
}

/**
 * Verifies that the Keycloak OIDC discovery endpoint is reachable before
 * initializing or redirecting, so unreachable/expired tunnels report a clear
 * connectivity error instead of poisoning the Keycloak singleton.
 */
export async function assertKeycloakReachable(): Promise<void> {
  const missingKeys = getMissingEnvKeys();
  if (missingKeys.length > 0) {
    throw new Error(`Thiếu biến môi trường cấu hình: ${missingKeys.join(', ')}`);
  }

  const wellKnownUrl = `${envConfig.keycloakUrl}/realms/${envConfig.keycloakRealm}/.well-known/openid-configuration`;
  const tunnelHint = isCloudflareTunnelUrl(envConfig.keycloakUrl)
    ? ' URL Cloudflare Tunnel có thể đã hết hạn hoặc dịch vụ Keycloak đang ngoại tuyến.'
    : ' Vui lòng kiểm tra dịch vụ Core.';

  let response: Response;
  try {
    response = await fetch(wellKnownUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    throw new Error(
      `Không thể kết nối tới Keycloak tại ${envConfig.keycloakUrl} (Realm: ${envConfig.keycloakRealm}).${tunnelHint}`,
    );
  }

  if (!response || !response.ok) {
    throw new Error(
      `Keycloak OIDC discovery trả về HTTP ${response?.status ?? 'UNKNOWN'} tại ${envConfig.keycloakUrl} (Realm: ${envConfig.keycloakRealm}).${tunnelHint}`,
    );
  }

  if (typeof response.json === 'function') {
    try {
      const metadata = (await response.json()) as { issuer?: unknown } | null;
      if (metadata && typeof metadata === 'object' && !metadata.issuer) {
        throw new Error('Phản hồi OIDC discovery không hợp lệ (thiếu issuer).');
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('OIDC discovery')) {
        throw err;
      }
    }
  }
}

/**
 * Initializes the singleton Keycloak instance once using Public Client + PKCE S256.
 * Guarded by both a module-level single-flight promise and `didInitialize` so
 * React StrictMode double-mounts or concurrent consumers never invoke `init()` twice.
 */
export function initKeycloakOnce(): Promise<boolean> {
  const kc = getKeycloakInstance();
  if (initCompleted || kc.didInitialize) {
    initCompleted = true;
    return Promise.resolve(Boolean(kc.authenticated));
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    await assertKeycloakReachable();
    if (initCompleted || kc.didInitialize) {
      initCompleted = true;
      return Boolean(kc.authenticated);
    }

    try {
      const authenticated = await kc.init(KEYCLOAK_INIT_OPTIONS);
      initCompleted = true;
      return authenticated;
    } catch (error: unknown) {
      const alreadyInitialized =
        error instanceof Error && error.message.includes('can only be initialized once');
      if (!alreadyInitialized) {
        throw error;
      }
      // Safety net: keycloak-js forbids a second init() on the same object. Replace it and continue.
      const authenticated = await replaceKeycloakInstance().init(KEYCLOAK_INIT_OPTIONS);
      initCompleted = true;
      return authenticated;
    }
  })().catch((error: unknown) => {
    // Only allow re-initializing if keycloak-js did NOT mark the instance as initialized.
    if (!getKeycloakInstance().didInitialize && !initCompleted) {
      initPromise = null;
    } else {
      initCompleted = true;
    }
    throw error;
  });

  return initPromise;
}

/**
 * Safely retries connectivity/auth without ever calling `kc.init()` a second time
 * on an already-initialized Keycloak instance.
 */
export async function reconnectKeycloak(): Promise<boolean> {
  const kc = getKeycloakInstance();
  if (!isKeycloakInitialized()) {
    initPromise = null;
    return initKeycloakOnce();
  }

  await assertKeycloakReachable();

  if (kc.authenticated) {
    await ensureFreshToken(30);
    return true;
  }

  return false;
}

export function resetKeycloakInit(): void {
  if (!keycloakInstance?.didInitialize && !initCompleted) {
    initPromise = null;
  }
}

/**
 * Only for unit tests to reset module-level singleton state between test cases.
 */
export function __resetKeycloakForTests(): void {
  keycloakInstance = null;
  initPromise = null;
  initCompleted = false;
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
