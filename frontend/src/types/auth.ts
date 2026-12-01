// SPDX-License-Identifier: Apache-2.0

export const APP_ROLES = ['Staff', 'Lead', 'IT_Admin', 'FinOps'] as const;

export type AppRole = (typeof APP_ROLES)[number];

export interface UserProfile {
  id: string;
  username: string;
  fullName: string;
  email: string;
}

export interface AuthContextValue {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: UserProfile | null;
  roles: AppRole[];
  authError: string | null;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  retryInit: () => Promise<void>;
  getAccessToken: () => Promise<string | null>;
}
