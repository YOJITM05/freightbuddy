import React from 'react';
import { RoutePath } from '../types/tracking';
import { corridor, describe } from '../lib/format';
import { city } from '../map/line';
import { EngineMark } from '../ui/TrainArt';

export interface StripTrain { journey_id: number; rake_number: string; route_name: string; progress_pct: number; status: string; delay_minutes: number }

interface Props { route: RoutePath; trains: StripTrain[]; onPick: (journeyId: number) => void }

/** The whole corridor as one line, with stations to scale and every train on it. */
export const CorridorStrip: React.FC<Props> = ({ route, trains, onPick }) => {
  const total = route.stations[route.stations.length - 1]?.cumulative_km || 1;
  const { name, ends } = corridor(route.corridor_name);
  let lastShown = -100, lastWide = -100;
  return (
    <section className="strip" aria-label={`${name}, ${ends}`}>
      <h2>{name} <span>{ends}, {total.toLocaleString('en-IN')} km</span></h2>
      <div className="strip__line">
        {route.stations.map((s, i) => {
          const at = (s.cumulative_km / total) * 100;
          const last = i === route.stations.length - 1;
          // On a phone, leave out a name that would touch its neighbour.
          const tight = !last && (at - lastShown < 35 || 100 - at < 25);
          if (!tight) lastShown = at;
          const crowded = !last && at - lastWide < 6;
          if (!crowded) lastWide = at;
          return <span key={s.code} className={`strip__stop${tight ? ' is-tight' : ''}${crowded ? ' is-crowded' : ''}`} style={{ left: `${at}%` }} title={s.name}><i /><b>{city(s)}</b></span>;
        })}
        {trains.map((t, i) => {
          const d = describe(t.status, t.delay_minutes);
          return (
            <button
              key={t.journey_id}
              type="button"
              className={`strip__train tone-${d.tone}${d.stopped ? ' is-stopped' : ''}${i % 2 ? ' is-high' : ''}`}
              style={{ left: `${t.progress_pct}%` }}
              onClick={() => onPick(t.journey_id)}
              aria-label={`${t.rake_number}, ${d.label}, ${Math.round(t.progress_pct)}% of the corridor`}
            >
              <EngineMark />
              <span className="strip__tip" aria-hidden="true">{t.rake_number}<b>{d.label}</b></span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
