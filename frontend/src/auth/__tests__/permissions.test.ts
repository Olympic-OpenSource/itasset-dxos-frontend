// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { extractRolesFromToken, hasAnyRole } from '../permissions';

describe('extractRolesFromToken', () => {
  it('returns empty array when token is undefined', () => {
    expect(extractRolesFromToken(undefined, 'frontend-web')).toEqual([]);
  });

  it('extracts recognized roles from realm_access and resource_access without duplicates', () => {
    const token = {
      realm_access: { roles: ['Staff', 'offline_access', 'uma_authorization'] },
      resource_access: {
        'frontend-web': { roles: ['Lead', 'Staff', 'UnknownRole'] },
      },
    };

    expect(extractRolesFromToken(token, 'frontend-web')).toEqual(['Staff', 'Lead']);
  });

  it('ignores roles from other clients', () => {
    const token = {
      resource_access: {
        'other-client': { roles: ['IT_Admin', 'FinOps'] },
      },
    };

    expect(extractRolesFromToken(token, 'frontend-web')).toEqual([]);
  });

  it('supports all four official roles', () => {
    const token = {
      realm_access: { roles: ['FinOps', 'IT_Admin', 'Lead', 'Staff'] },
    };

    expect(extractRolesFromToken(token, 'frontend-web')).toEqual([
      'Staff',
      'Lead',
      'IT_Admin',
      'FinOps',
    ]);
  });
});

describe('hasAnyRole', () => {
  it('allows access when allowedRoles is omitted or empty', () => {
    expect(hasAnyRole([], undefined)).toBe(true);
    expect(hasAnyRole(['Staff'], [])).toBe(true);
  });

  it('denies access when user has no roles and route requires roles', () => {
    expect(hasAnyRole([], ['Staff'])).toBe(false);
  });

  it('allows access when user has at least one matching role', () => {
    expect(hasAnyRole(['Staff', 'Lead'], ['Lead', 'IT_Admin'])).toBe(true);
  });

  it('denies access when user roles do not match required roles', () => {
    expect(hasAnyRole(['Staff'], ['FinOps'])).toBe(false);
    expect(hasAnyRole(['FinOps'], ['Staff', 'Lead'])).toBe(false);
  });
});
