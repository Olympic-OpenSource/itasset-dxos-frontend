// SPDX-License-Identifier: Apache-2.0
import { createBrowserRouter } from 'react-router-dom';
import { ProtectedRoute } from '../auth/ProtectedRoute';
import { MainLayout } from '../layouts/MainLayout';
import { AnalyticsPage } from '../pages/Analytics/AnalyticsPage';
import { FinOpsAIPage } from '../pages/FinOpsAI/FinOpsAIPage';
import { ForbiddenPage } from '../pages/Forbidden/ForbiddenPage';
import { HomePage } from '../pages/Home/HomePage';
import { NotFoundPage } from '../pages/NotFound/NotFoundPage';
import { ProcessPage } from '../pages/Process/ProcessPage';
import { SelfServicePage } from '../pages/SelfService/SelfServicePage';

export const appRouter = createBrowserRouter([
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <MainLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: 'self-service',
        element: (
          <ProtectedRoute allowedRoles={['Staff', 'Lead', 'IT_Admin']}>
            <SelfServicePage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'process',
        element: (
          <ProtectedRoute allowedRoles={['Lead', 'IT_Admin']}>
            <ProcessPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'analytics',
        element: (
          <ProtectedRoute allowedRoles={['FinOps', 'IT_Admin']}>
            <AnalyticsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'finops-ai',
        element: (
          <ProtectedRoute allowedRoles={['FinOps', 'IT_Admin']}>
            <FinOpsAIPage />
          </ProtectedRoute>
        ),
      },
      {
        path: '403',
        element: <ForbiddenPage />,
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
]);
