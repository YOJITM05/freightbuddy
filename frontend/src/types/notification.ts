export interface AlertItem {
  id: number;
  user_id?: number;
  journey_id?: number;
  rake_number?: string;
  severity: 'critical' | 'warning' | 'info';
  message: string;
  created_at: string;
  is_read: boolean;
}

export interface AlertSummaryResponse {
  total_count: number;
  unread_count: number;
  critical_count: number;
  alerts: AlertItem[];
}
