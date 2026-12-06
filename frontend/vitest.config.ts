// SPDX-License-Identifier: Apache-2.0
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
    // Deterministic config so auth/API modules do not depend on a developer's local .env
    env: {
      VITE_KEYCLOAK_URL: 'http://localhost:8080',
      VITE_KEYCLOAK_REALM: 'itasset-core',
      VITE_KEYCLOAK_CLIENT_ID: 'frontend-web',
      VITE_API_BASE_URL: 'http://localhost:9080/api/v1',
    },
  },
});
