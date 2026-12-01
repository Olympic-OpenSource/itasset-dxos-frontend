// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from 'react';
import { AuthErrorScreen } from '../components/feedback/AuthErrorScreen';
import { LoadingScreen } from '../components/feedback/LoadingScreen';
import { ForbiddenPage } from '../pages/Forbidden/ForbiddenPage';
import { LoginPage } from '../pages/Login/LoginPage';
import type { AppRole } from '../types/auth';
import { useAuth } from './AuthProvider';
import { hasAnyRole } from './permissions';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: readonly AppRole[];
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { isLoading, isAuthenticated, authError, roles, retryInit } = useAuth();

  if (isLoading) {
    return <LoadingScreen message="Đang xác thực phiên đăng nhập Keycloak..." />;
  }

  if (authError) {
    return <AuthErrorScreen message={authError} onRetry={() => void retryInit()} />;
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  if (!hasAnyRole(roles, allowedRoles)) {
    return <ForbiddenPage requiredRoles={allowedRoles} />;
  }

  return <>{children}</>;
}
