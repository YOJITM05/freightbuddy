import React from 'react';
import { clock } from '../lib/format';

/** What the arrival model adds to a train. Any of it can be missing. */
export interface EtaExtras {
  eta_low?: string | null;
  eta_high?: string | null;
  late_chance?: number | null;
  eta_reasons?: { label: string; minutes: number }[] | null;
}

/** "4:10 pm to 5:20 pm", the chance of being late, and what moves the time most. */
export const EtaWindow: React.FC<{ train: EtaExtras }> = ({ train }) => {
  if (!train.eta_low || !train.eta_high) return null;
  const reasons = (train.eta_reasons ?? []).filter((r) => Math.round(r.minutes) !== 0).sort((a, b) => Math.abs(b.minutes) - Math.abs(a.minutes)).slice(0, 3);
  return (
    <div className="window">
      <p><span>Likely between</span><b>{clock(train.eta_low)} and {clock(train.eta_high)}</b></p>
      {typeof train.late_chance === 'number' && (
        <p><span>Chance of being late</span><b>{Math.round(train.late_chance)}%</b><i style={{ '--w': train.late_chance / 100 } as React.CSSProperties} /></p>
      )}
      {reasons.length > 0 && <ul>{reasons.map((r) => <li key={r.label}><span>{r.label}</span><b>{r.minutes > 0 ? '+' : '−'}{Math.abs(Math.round(r.minutes))} min</b></li>)}</ul>}
    </div>
  );
};
