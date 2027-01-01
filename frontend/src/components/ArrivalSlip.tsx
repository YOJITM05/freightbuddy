import React from 'react';
import { Link } from 'react-router-dom';
import { Dialog } from '../ui/Dialog';
import { both, clock, corridor, describe } from '../lib/format';
import type { DashboardCard } from '../pages/DashboardPage';

/** Everything known about one train, printed like a slip at a goods office. */
export const ArrivalSlip: React.FC<{ train: DashboardCard; onClose: () => void }> = ({ train, onClose }) => {
  const d = describe(train.status, train.delay_minutes);
  const lines: [string, string, string?][] = [
    ['From', train.origin_yard || 'Not known'],
    ['To', train.destination_yard || 'Not known'],
    ['Near', train.current_station, `${Math.round(train.progress_pct)}% along the ${corridor(train.route_name).name}`],
    ['Cargo', train.commodity, train.wagon_type],
    ['Booked by', train.shipper_name || 'Not known'],
    ['Engine', train.loco_type || 'Not known'],
  ];
  if (train.halt_reason) lines.push(['Stopped for', train.halt_reason]);
  if (train.eta_low && train.eta_high) lines.push(['Between', both(train.eta_low, train.eta_high), typeof train.late_chance === 'number' ? `${Math.round(train.late_chance)}% chance of being late` : undefined]);
  return (
    <Dialog label={`Arrival slip for ${train.rake_number}`} onClose={onClose} className="dialog--slip">
      <div className="slot" aria-hidden="true" />
      <div className="slip">
        <div className="slip__head">
          <div><h2>ARRIVAL SLIP</h2><p>{train.rake_number}</p></div>
          <span className={`stamp tone-${d.tone}`}>{d.label}</span>
        </div>
        <ul>
          {lines.map(([name, value, note], i) => (
            <li key={name} style={{ '--i': i } as React.CSSProperties}><span>{name}</span><b>{value}</b>{note && <small>{note}</small>}</li>
          ))}
          <li style={{ '--i': lines.length } as React.CSSProperties}><span>Planned</span><b>{clock(train.scheduled_arrival)}</b></li>
        </ul>
        <p className="slip__total" style={{ '--i': lines.length + 1 } as React.CSSProperties}><span>Now expected</span><strong>{clock(train.predicted_eta)}</strong></p>
        <p className="slip__foot" style={{ '--i': lines.length + 2 } as React.CSSProperties}>Sample data for demonstration. Not a railway document.</p>
      </div>
      <div className="dialog__actions">
        <Link className="btn btn--amber" to={`/tracking?train=${train.journey_id}`}>Show on map</Link>
        <button type="button" className="btn btn--line" onClick={onClose}>Close</button>
      </div>
    </Dialog>
  );
};
