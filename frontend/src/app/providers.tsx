// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from 'react';
import { AuthProvider } from '../auth/AuthProvider';

export function AppProviders({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}
