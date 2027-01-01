import React, { useEffect, useState } from 'react';
import { fetchModelCard, ModelCard } from '../api/arrivals';
import { Dialog } from '../ui/Dialog';
import { Loading, Problem } from '../ui/Band';
import { Bars } from '../ui/Bars';
import { duration } from '../lib/format';

export const ModelDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [card, setCard] = useState<ModelCard | null>(null);
  const [failed, setFailed] = useState(false);

  const load = () => {
    setFailed(false);
    fetchModelCard().then(setCard).catch(() => setFailed(true));
  };
  useEffect(load, []);

  return (
    <Dialog label="How arrival times are predicted" onClose={onClose}>
      <h2>How arrival times are predicted</h2>
      {failed ? <Problem text="Model details could not be loaded. Check your connection, then try again." onRetry={load} /> : !card ? <Loading text="Loading model details" /> : (
        <>
          <p>A machine learning model studied {card.data}. It was then tested on the newest trips, which it had never seen.</p>
          {card.simulated && <p className="note">The trips were made by a computer program, so these scores do not yet tell you how close it gets with real trains.</p>}
          <dl className="figures figures--3">
            <div><dt>Average miss</dt><dd>{Math.round(card.test.average_miss_min)} min</dd></div>
            <div><dt>Arrived inside the window</dt><dd>{Math.round(card.test.inside_window_pct)}%</dd></div>
            <div><dt>Average width of the window</dt><dd>{duration(card.test.average_window_min)}</dd></div>
          </dl>
          <h3>Is it better than a simple guess?</h3>
          <p>{card.better_than_best_guess_pct > 0 ? `Yes, by ${card.better_than_best_guess_pct}%.` : 'Not yet.'} Average miss in minutes, so shorter is better:</p>
          <Bars label="Average miss, in minutes" unit=" min" rows={[
            { key: 'model', label: 'This model', value: card.test.average_miss_min },
            ...Object.entries(card.simple_guesses).sort((a, b) => a[1] - b[1]).map(([label, value]) => ({ key: label, label, value })),
          ]} />
          <h3>It is surer close to the destination</h3>
          <Bars label="Average miss by distance left" unit=" min" rows={card.by_distance.map((d) => ({
            key: d.from_km, label: d.from_km === 0 ? `Under ${d.to_km} km left` : d.to_km >= 5000 ? `Over ${d.from_km.toLocaleString('en-IN')} km left` : `${d.from_km} to ${d.to_km.toLocaleString('en-IN')} km left`, value: d.average_miss_min,
          }))} />
          {card.harder_railway && <p className="muted small">On a made-up railway with more and longer stops, only {Math.round(card.harder_railway.inside_window_pct)}% of trains arrived inside the window. Recorded trips are needed before anyone relies on it.</p>}
        </>
      )}
      <div className="dialog__actions"><button type="button" className="btn btn--line" onClick={onClose}>Close</button></div>
    </Dialog>
  );
};
