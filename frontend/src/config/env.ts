// SPDX-License-Identifier: Apache-2.0

export interface EnvConfig {
  keycloakUrl: string;
  keycloakRealm: string;
  keycloakClientId: string;
  apiBaseUrl: string;
}

function readRequiredEnv(key: keyof ImportMetaEnv): string {
  const value = import.meta.env[key];
  if (typeof value !== 'string' || value.trim().length === 0) {
    return '';
  }
  return value.trim().replace(/\/+$/, '');
}

export const envConfig: EnvConfig = {
  keycloakUrl: readRequiredEnv('VITE_KEYCLOAK_URL'),
  keycloakRealm: readRequiredEnv('VITE_KEYCLOAK_REALM'),
  keycloakClientId: readRequiredEnv('VITE_KEYCLOAK_CLIENT_ID'),
  apiBaseUrl: readRequiredEnv('VITE_API_BASE_URL'),
};

export function getMissingEnvKeys(): string[] {
  const missing: string[] = [];
  if (!envConfig.keycloakUrl) missing.push('VITE_KEYCLOAK_URL');
  if (!envConfig.keycloakRealm) missing.push('VITE_KEYCLOAK_REALM');
  if (!envConfig.keycloakClientId) missing.push('VITE_KEYCLOAK_CLIENT_ID');
  if (!envConfig.apiBaseUrl) missing.push('VITE_API_BASE_URL');
  return missing;
}
