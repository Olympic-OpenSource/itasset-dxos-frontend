// SPDX-License-Identifier: Apache-2.0
import { RouterProvider } from 'react-router-dom';
import { appRouter } from './router';

export function App() {
  return <RouterProvider router={appRouter} />;
}
