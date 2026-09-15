import axios from 'axios';
import { HaltReason, OperationalBoardResponse, LogHaltPayload, LogHaltResponse, HaltOut } from '../types/halt';

const API_BASE = '/api';

export const fetchHaltReasons = async (token: string): Promise<HaltReason[]> => {
  const res = await axios.get<HaltReason[]>(`${API_BASE}/halts/reasons`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  return res.data;
};

export const fetchOperationalBoard = async (token: string): Promise<OperationalBoardResponse> => {
  const res = await axios.get<OperationalBoardResponse>(`${API_BASE}/halts/board`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  return res.data;
};

export const logHalt = async (token: string, payload: LogHaltPayload): Promise<LogHaltResponse> => {
  const res = await axios.post<LogHaltResponse>(`${API_BASE}/halts/log`, payload, {
    headers: { Authorization: `Bearer ${token}` }
  });
  return res.data;
};

export const resolveHalt = async (token: string, haltId: number): Promise<HaltOut> => {
  const res = await axios.post<HaltOut>(`${API_BASE}/halts/resolve`, { halt_id: haltId }, {
    headers: { Authorization: `Bearer ${token}` }
  });
  return res.data;
};
