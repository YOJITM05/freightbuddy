import axios from 'axios';
import { TrackingMapResponse } from '../types/tracking';

const API_BASE = '/api';

export const fetchTrackingMap = async (token: string): Promise<TrackingMapResponse> => {
  const response = await axios.get<TrackingMapResponse>(`${API_BASE}/tracking/map`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return response.data;
};
