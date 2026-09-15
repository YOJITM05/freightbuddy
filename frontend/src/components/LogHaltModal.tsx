import React, { useState } from 'react';
import { HaltReason, OperationalBoardEntry } from '../types/halt';
import { X, AlertCircle } from 'lucide-react';

interface Props {
  entry: OperationalBoardEntry | null;
  reasons: HaltReason[];
  onClose: () => void;
  onSubmit: (journeyId: number, stationCode: string, reasonId: number) => Promise<void>;
}

export const LogHaltModal: React.FC<Props> = ({ entry, reasons, onClose, onSubmit }) => {
  const [selectedReasonId, setSelectedReasonId] = useState<number>(reasons[0]?.id || 1);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!entry) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(entry.journey_id, entry.current_station_code, Number(selectedReasonId));
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to log halt');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-lg font-bold text-slate-100">Log Operational Halt</h3>
            <p className="text-xs text-slate-400">Rake #{entry.rake_number} — {entry.current_station_name}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-950/50 border border-red-500/40 rounded-xl text-xs text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Station Location
            </label>
            <input
              type="text"
              readOnly
              value={`${entry.current_station_name} (${entry.current_station_code})`}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-300 cursor-not-allowed"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Standardized Halt Reason Code
            </label>
            <select
              value={selectedReasonId}
              onChange={(e) => setSelectedReasonId(Number(e.target.value))}
              className="w-full bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 outline-none transition-all"
            >
              {reasons.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label} ({r.category || 'General'})
                </option>
              ))}
            </select>
          </div>

          <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl text-sm font-semibold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50 shadow-lg shadow-emerald-500/20 transition-all"
            >
              {submitting ? 'Logging...' : 'Confirm & Notify Customer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
