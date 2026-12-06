// SPDX-License-Identifier: Apache-2.0
import type { KeycloakTokenParsed } from 'keycloak-js';
import { APP_ROLES, type AppRole } from '../types/auth';

const APP_ROLE_SET = new Set<string>(APP_ROLES);

export const ROLE_LABELS: Record<AppRole, string> = {
  Staff: 'Nhân viên (Staff)',
  Lead: 'Trưởng nhóm (Lead)',
  IT_Admin: 'Quản trị CNTT (IT_Admin)',
  FinOps: 'Tài chính Cloud (FinOps)',
};

/**
 * Extracts recognized application roles from Keycloak JWT claims.
 * Supports both Realm Roles (realm_access.roles) and Client Roles
 * (resource_access[clientId].roles), returning a deduplicated union.
 */
export function extractRolesFromToken(
  tokenParsed: KeycloakTokenParsed | undefined,
  clientId: string,
): AppRole[] {
  if (!tokenParsed) {
    return [];
  }

  const rawRoles = new Set<string>();

  if (Array.isArray(tokenParsed.realm_access?.roles)) {
    for (const role of tokenParsed.realm_access.roles) {
      rawRoles.add(role);
    }
  }

  const clientRoles = tokenParsed.resource_access?.[clientId]?.roles;
  if (Array.isArray(clientRoles)) {
    for (const role of clientRoles) {
      rawRoles.add(role);
    }
  }

  return APP_ROLES.filter((role) => rawRoles.has(role) && APP_ROLE_SET.has(role));
}

export function hasAnyRole(userRoles: readonly AppRole[], allowedRoles?: readonly AppRole[]): boolean {
  if (!allowedRoles || allowedRoles.length === 0) {
    return true;
  }
  if (userRoles.length === 0) {
    return false;
  }
  return allowedRoles.some((role) => userRoles.includes(role));
}
