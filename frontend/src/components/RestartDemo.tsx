import React, { useState } from 'react';
import { resetSimulation } from '../api/simulation';
import { toast } from '../ui/toast';

/** Demo trains finish their trip after a few minutes. Staff can send them out again. */
export const RestartDemo: React.FC<{ onDone: () => void; className?: string }> = ({ onDone, className = 'btn btn--line' }) => {
  const [busy, setBusy] = useState(false);
  const restart = async () => {
    setBusy(true);
    try {
      await resetSimulation();
      onDone();
      toast('Demo restarted. All trains are back on the line.');
    } catch {
      toast('The demo could not be restarted. Try again in a minute.', true);
    } finally {
      setBusy(false);
    }
  };
  return <button type="button" className={className} onClick={restart} disabled={busy} aria-busy={busy}>Restart demo</button>;
};
