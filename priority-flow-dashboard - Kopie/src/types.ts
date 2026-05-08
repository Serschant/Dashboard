/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface PriorityItem {
  id: string;
  label: string;
  arrivalTime: Date;
  producedAt: Date;
  hoursRemaining: number | null;
  derivative: string; // Store exactly what user entered
  type: 'sensor' | 'manual' | 'automated';
}

export interface DashboardMetrics {
  totalItems: number;
  averagePriority: number;
  criticalCount: number;
}
