// SPDX-License-Identifier: Apache-2.0

export interface EnvConfig {
  keycloakUrl: string;
  keycloakRealm: string;
  keycloakClientId: string;
  apiBaseUrl: string;
  metabaseBaseUrl: string;
  metabaseDashboardUrl: string;
  analyticsEmbedMock: boolean;
}

function readOptionalEnv(key: keyof ImportMetaEnv): string {
  const value = import.meta.env[key];
  if (typeof value !== 'string' || value.trim().length === 0) {
    return '';
  }
  return value.trim().replace(/\/+$/, '');
}

function readBooleanEnv(key: keyof ImportMetaEnv): boolean {
  return readOptionalEnv(key).toLowerCase() === 'true';
}

export function sanitizeHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().replace(/\/+$/, '');
    }
    return '';
  } catch {
    return '';
  }
}

export const envConfig: EnvConfig = {
  keycloakUrl: readOptionalEnv('VITE_KEYCLOAK_URL'),
  keycloakRealm: readOptionalEnv('VITE_KEYCLOAK_REALM'),
  keycloakClientId: readOptionalEnv('VITE_KEYCLOAK_CLIENT_ID'),
  apiBaseUrl: readOptionalEnv('VITE_API_BASE_URL'),
  metabaseBaseUrl: sanitizeHttpUrl(readOptionalEnv('VITE_METABASE_BASE_URL')),
  metabaseDashboardUrl: sanitizeHttpUrl(readOptionalEnv('VITE_METABASE_DASHBOARD_URL')),
  analyticsEmbedMock: readBooleanEnv('VITE_ANALYTICS_EMBED_MOCK'),
};

export function getMissingEnvKeys(): string[] {
  const missing: string[] = [];
  if (!envConfig.keycloakUrl) missing.push('VITE_KEYCLOAK_URL');
  if (!envConfig.keycloakRealm) missing.push('VITE_KEYCLOAK_REALM');
  if (!envConfig.keycloakClientId) missing.push('VITE_KEYCLOAK_CLIENT_ID');
  if (!envConfig.apiBaseUrl) missing.push('VITE_API_BASE_URL');
  return missing;
}
