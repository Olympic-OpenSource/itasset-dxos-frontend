// SPDX-License-Identifier: Apache-2.0
import { createBrowserRouter } from 'react-router-dom';
import { MainLayout } from '../layouts/MainLayout';
import { AnalyticsPage } from '../pages/Analytics/AnalyticsPage';
import { FinOpsAIPage } from '../pages/FinOpsAI/FinOpsAIPage';
import { HomePage } from '../pages/Home/HomePage';
import { NotFoundPage } from '../pages/NotFound/NotFoundPage';
import { ProcessPage } from '../pages/Process/ProcessPage';
import { SelfServicePage } from '../pages/SelfService/SelfServicePage';

export const appRouter = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'self-service', element: <SelfServicePage /> },
      { path: 'process', element: <ProcessPage /> },
      { path: 'analytics', element: <AnalyticsPage /> },
      { path: 'finops-ai', element: <FinOpsAIPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

