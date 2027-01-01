import { useState, useEffect, useCallback } from 'react';
import { fetchOperationalBoard, fetchHaltReasons, logHalt, resolveHalt } from '../api/halts';
import { OperationalBoardEntry, HaltReason } from '../types/halt';

const POLL_INTERVAL = 15000;

export const useOperationalBoard = (token: string | null) => {
  const [board, setBoard] = useState<OperationalBoardEntry[]>([]);
  const [reasons, setReasons] = useState<HaltReason[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!token) return;
    try {
      const [boardRes, reasonsRes] = await Promise.all([
        fetchOperationalBoard(token),
        fetchHaltReasons(token)
      ]);
      setBoard(boardRes.board);
      setReasons(reasonsRes);
      setError(null);
    } catch (err: any) {
      console.error('Operational board request failed:', err);
      setError('The list of stops could not be loaded. Check your connection, then try again.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, POLL_INTERVAL);
    return () => clearInterval(interval);
  }, [loadData]);

  // Both throw when the server refuses, so the page never shows a change that was not saved.
  const handleLogHalt = async (journeyId: number, stationCode: string, reasonId: number) => {
    if (!token) return;
    await logHalt(token, { journey_id: journeyId, station_code: stationCode, reason_id: reasonId });
    await loadData();
  };

  const handleResolveHalt = async (haltId: number) => {
    if (!token) return;
    await resolveHalt(token, haltId);
    await loadData();
  };

  return { board, reasons, loading, error, refresh: loadData, logHalt: handleLogHalt, resolveHalt: handleResolveHalt };
};
