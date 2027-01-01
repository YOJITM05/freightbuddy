import React, { useState } from 'react';
import { useOperationalBoard } from '../hooks/useOperationalBoard';
import { OperationalBoardEntry, HaltReason } from '../types/halt';
import { Band, Loading, Problem } from '../ui/Band';
import { Count, spot } from '../ui/motion';
import { Dialog } from '../ui/Dialog';
import { toast } from '../ui/toast';
import { clock, describe } from '../lib/format';

interface LogProps {
  entry: OperationalBoardEntry;
  reasons: HaltReason[];
  onClose: () => void;
  onSave: (reasonId: number) => Promise<void>;
}

const LogStop: React.FC<LogProps> = ({ entry, reasons, onClose, onSave }) => {
  const [reason, setReason] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason === null) { setError('Choose why the train stopped.'); return; }
    setBusy(true);
    setError('');
    try {
      await onSave(reason);
      onClose();
    } catch {
      setError('The stop was not saved. Check your connection, then try again.');
      setBusy(false);
    }
  };

  return (
    <Dialog label={`Log a stop for ${entry.rake_number}`} onClose={onClose}>
      <form onSubmit={submit}>
        <h2>Log a stop</h2>
        <p>{entry.rake_number} at {entry.current_station_name} ({entry.current_station_code}). The customer gets an alert when you save.</p>
        <fieldset className="reasons">
          <legend>Why did it stop?</legend>
          {reasons.map((r) => (
            <label key={r.id}><input type="radio" name="reason" value={r.id} checked={reason === r.id} onChange={() => { setReason(r.id); setError(''); }} /><span><b>{r.label}</b>{r.category && <small>{r.category}</small>}</span></label>
          ))}
        </fieldset>
        {error && <p className="errors" role="alert">{error}</p>}
        <div className="dialog__actions">
          <button type="submit" className="btn btn--amber" disabled={busy} aria-busy={busy}>Save stop</button>
          <button type="button" className="btn btn--line" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Dialog>
  );
};

export const HaltManagementPage: React.FC<{ token: string }> = ({ token }) => {
  const { board, reasons, loading, error, refresh, logHalt, resolveHalt } = useOperationalBoard(token);
  const [entry, setEntry] = useState<OperationalBoardEntry | null>(null);
  const [clearing, setClearing] = useState<number | null>(null);

  if (loading) return <Loading text="Loading the stops" />;
  if (!board.length && error) return <Problem text={error} onRetry={refresh} />;

  const isStopped = (r: OperationalBoardEntry) => r.status.toLowerCase() === 'halted' || Boolean(r.active_halt_id);
  const rows = [...board].sort((a, b) => Number(isStopped(b)) - Number(isStopped(a)) || b.delay_minutes - a.delay_minutes);
  const stopped = rows.filter(isStopped).length;

  const clear = async (r: OperationalBoardEntry) => {
    setClearing(r.journey_id);
    try {
      await resolveHalt(r.active_halt_id || r.journey_id);
      toast(`${r.rake_number} is moving again.`);
    } catch {
      toast(`The stop for ${r.rake_number} was not cleared. Try again.`, true);
    } finally {
      setClearing(null);
    }
  };

  return (
    <>
      <Band
        title={<><Count value={stopped} /> {stopped === 1 ? 'train' : 'trains'} stopped, <Count value={rows.length - stopped} /> moving</>}
        lead="Log why a train stopped and clear it when it moves. The customer is told each time."
      />
      {error && <Problem text={`${error} What you see may be out of date.`} onRetry={refresh} />}
      {rows.length === 0 && <div className="empty"><h2>No trains on the line</h2><p>Restart the demo from the Map page to send the sample trains out again.</p></div>}
      <ul className="board">
        {rows.map((r) => {
          const halted = isStopped(r);
          const d = describe(halted ? 'halted' : r.status, r.delay_minutes);
          return (
            <li key={r.journey_id} className={halted ? 'is-stopped' : ''} onPointerMove={spot}>
              <div><h3>{r.rake_number}</h3><p>{r.commodity}</p></div>
              <div><span className={`tag tone-${d.tone}`}>{d.label}</span><p>{halted ? r.halt_reason || 'Held at a signal' : 'Moving'}</p></div>
              <dl>
                <div><dt>Near</dt><dd>{r.current_station_name}</dd></div>
                <div><dt>Now expected</dt><dd>{clock(r.predicted_eta)}</dd></div>
              </dl>
              {halted
                ? <button type="button" className="btn btn--good" disabled={clearing === r.journey_id} aria-busy={clearing === r.journey_id} onClick={() => clear(r)}>Clear stop</button>
                : <button type="button" className="btn btn--line" onClick={() => setEntry(r)}>Log a stop</button>}
            </li>
          );
        })}
      </ul>
      {entry && (
        <LogStop
          entry={entry}
          reasons={reasons}
          onClose={() => setEntry(null)}
          onSave={async (reasonId) => {
            await logHalt(entry.journey_id, entry.current_station_code, reasonId);
            toast(`Stop saved for ${entry.rake_number}. The customer has an alert.`);
          }}
        />
      )}
    </>
  );
};
