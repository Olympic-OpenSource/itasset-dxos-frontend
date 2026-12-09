// SPDX-License-Identifier: Apache-2.0
import type { AppRole } from '../types/auth';

export type NavSpaceCode = 'HOME' | 'H' | 'P' | 'D' | 'I';

export interface NavItemConfig {
  id: string;
  code: NavSpaceCode;
  label: string;
  subtitle: string;
  path: string;
  allowedRoles?: readonly AppRole[];
}

export const NAVIGATION_ITEMS: readonly NavItemConfig[] = [
  {
    id: 'home',
    code: 'HOME',
    label: 'Tổng quan hệ thống',
    subtitle: 'Trạng thái phiên & Điều hướng',
    path: '/',
  },
  {
    id: 'self-service',
    code: 'H',
    label: 'Cổng Cá nhân',
    subtitle: 'Self-service',
    path: '/self-service',
    allowedRoles: ['Staff', 'Lead', 'IT_Admin'],
  },
  {
    id: 'process',
    code: 'P',
    label: 'Quy trình & Nhân sự',
    subtitle: 'Process & People',
    path: '/process',
    allowedRoles: ['Lead', 'IT_Admin'],
  },
  {
    id: 'analytics',
    code: 'D',
    label: 'Phân tích Chi phí',
    subtitle: 'FinOps Analytics',
    path: '/analytics',
    allowedRoles: ['FinOps', 'IT_Admin'],
  },
  {
    id: 'finops-ai',
    code: 'I',
    label: 'Trợ lý FinOps AI',
    subtitle: 'FinOps Intelligence',
    path: '/finops-ai',
    allowedRoles: ['FinOps', 'IT_Admin'],
  },
];
