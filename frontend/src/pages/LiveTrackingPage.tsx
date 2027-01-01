import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CloudFog, Hand, Pause, Play } from 'lucide-react';
import { useTrackingMap } from '../hooks/useTrackingMap';
import { LiveTrackingMap } from '../components/LiveTrackingMap';
import { ModelDialog } from '../components/ModelDialog';
import { RestartDemo } from '../components/RestartDemo';
import { Loading, Problem } from '../ui/Band';
import { toast } from '../ui/toast';
import { triggerSimulationTick, injectSimulationHalt, updateSimulationSpeed } from '../api/simulation';
import { clock, corridor, describe } from '../lib/format';

interface Props {
  token: string;
  canControl: boolean;
}

export const LiveTrackingPage: React.FC<Props> = ({ token, canControl }) => {
  const { markers, routes, loading, error, refetch } = useTrackingMap(token);
  const [params] = useSearchParams();
  const [selectedId, setSelectedId] = useState<number | null>(Number(params.get('train')) || null);
  const [isSimulating, setIsSimulating] = useState<boolean>(true);
  const [showModel, setShowModel] = useState<boolean>(false);
  const [foggy, setFoggy] = useState<Set<number>>(new Set());
  const list = useRef<HTMLUListElement>(null);

  // Each pass moves every train on the server, then loads the new positions. The
  // marker glides between them. It waits for the last answer, so a slow server is
  // never sent a pile of requests, and it rests while the tab is hidden.
  useEffect(() => {
    if (!isSimulating || !canControl) return;
    let timer = 0, over = false;
    const pass = async () => {
      if (!document.hidden) {
        try {
          await triggerSimulationTick();
          if (!over) await refetch();
        } catch (err) {
          console.warn('Simulation tick failed:', err);
        }
      }
      if (!over) timer = window.setTimeout(pass, 1500);
    };
    timer = window.setTimeout(pass, 1500);
    return () => { over = true; clearTimeout(timer); };
  }, [isSimulating, canControl, refetch]);

  useEffect(() => {
    list.current?.querySelector('[aria-expanded="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [selectedId]);

  const selected = markers.find((m) => m.journey_id === selectedId);

  const hold = async () => {
    if (!selected) return;
    try {
      await injectSimulationHalt(selected.journey_id, 25, 'Signal delay');
      refetch();
      toast(`${selected.rake_number} is now held at a signal. Clear it on the Stops page.`);
    } catch {
      toast(`${selected.rake_number} could not be held. Try again.`, true);
    }
  };

  const toggleFog = async () => {
    if (!selected) return;
    const clearing = foggy.has(selected.journey_id);
    try {
      await updateSimulationSpeed(selected.journey_id, clearing ? 75 : 35, clearing ? 1 : 1.35);
      setFoggy((old) => { const all = new Set(old); clearing ? all.delete(selected.journey_id) : all.add(selected.journey_id); return all; });
      refetch();
      toast(clearing ? `Fog cleared. ${selected.rake_number} is back to 75 km/h.` : `${selected.rake_number} slowed to 35 km/h in fog.`);
    } catch {
      toast('The weather could not be changed. Try again.', true);
    }
  };

  if (loading) return <Loading text="Finding the trains" />;
  if (!routes.length && error) return <Problem text={error} onRetry={refetch} />;

  return (
    <>
      <div className="headline">
        <div>
          <h1>Map</h1>
          <p>{canControl ? (isSimulating ? 'Sample trains are moving at demo speed.' : 'Trains are paused.') : 'Positions update every 15 seconds.'} <button type="button" className="link" onClick={() => setShowModel(true)}>How arrival times are predicted</button></p>
        </div>
        {canControl && (
          <div className="row">
            <button type="button" className="btn btn--amber" onClick={() => setIsSimulating(!isSimulating)}>
              {isSimulating ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}{isSimulating ? 'Pause trains' : 'Move trains'}
            </button>
            <RestartDemo onDone={refetch} />
          </div>
        )}
      </div>
      {error && <Problem text={`${error} What you see may be out of date.`} onRetry={refetch} />}

      <div className="track">
        <LiveTrackingMap markers={markers} routes={routes} selectedId={selectedId} onSelect={setSelectedId} />
        <section className="track__side" aria-label="Trains on the map">
          {markers.length === 0 && <div className="empty"><p>Every train has arrived.{canControl ? ' Press Restart demo to send them out again.' : ''}</p></div>}
          <ul ref={list}>
            {markers.map((m) => {
              const d = describe(m.status, m.delay_minutes), on = m.journey_id === selectedId;
              return (
                <li key={m.journey_id} className={on ? 'is-on' : ''}>
                  <button type="button" aria-expanded={on} onClick={() => setSelectedId(on ? null : m.journey_id)}>
                    <b>{m.rake_number}</b><span className={`tag tone-${d.tone}`}>{d.label}</span>
                    <span className="track__cargo">{m.commodity}</span>
                  </button>
                  {on && (
                    <div className="track__more">
                      <dl>
                        <div><dt>Now expected</dt><dd>{clock(m.predicted_eta)}</dd></div>
                        <div><dt>Near</dt><dd>{m.current_station_name}</dd></div>
                        <div><dt>Line</dt><dd>{corridor(m.route_name).name}</dd></div>
                        <div><dt>Distance done</dt><dd>{Math.round(m.progress_pct)}%</dd></div>
                        {m.active_halt_reason && <div><dt>Stopped for</dt><dd>{m.active_halt_reason}</dd></div>}
                      </dl>
                      {canControl && (
                        <div className="row">
                          {!d.stopped && <button type="button" className="btn btn--line btn--small" onClick={hold}><Hand aria-hidden="true" />Hold 25 min</button>}
                          <button type="button" className="btn btn--line btn--small" aria-pressed={foggy.has(m.journey_id)} onClick={toggleFog}><CloudFog aria-hidden="true" />{foggy.has(m.journey_id) ? 'Clear fog' : 'Add fog'}</button>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      {showModel && <ModelDialog onClose={() => setShowModel(false)} />}
    </>
  );
};

export default LiveTrackingPage;
