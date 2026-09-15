import axios from 'axios';
import { AlertSummaryResponse, AlertItem } from '../types/notification';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string) || '/api';

export async function fetchNotifications(token: string): Promise<AlertSummaryResponse> {
  const response = await axios.get<AlertSummaryResponse>(`${API_BASE_URL}/notifications`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  return response.data;
}

export async function acknowledgeNotification(token: string, alertId: number): Promise<void> {
  await axios.post(
    `${API_BASE_URL}/notifications/${alertId}/acknowledge`,
    {},
    { headers: { Authorization: `Bearer ${token}` } }
  );
}

export async function clearAllNotifications(token: string): Promise<void> {
  await axios.post(
    `${API_BASE_URL}/notifications/clear`,
    {},
    { headers: { Authorization: `Bearer ${token}` } }
  );
}

export async function triggerDemoNotification(token: string): Promise<AlertItem> {
  const response = await axios.post<AlertItem>(
    `${API_BASE_URL}/notifications/trigger-demo`,
    {},
    { headers: { Authorization: `Bearer ${token}` } }
  );
  return response.data;
}
