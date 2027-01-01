import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CloudFog, Hand, LocateFixed, Pause, Play, Sparkles, Square, X } from 'lucide-react';
import { useTrackingMap } from '../hooks/useTrackingMap';
import { LiveTrackingMap, MapTrain } from '../components/LiveTrackingMap';
import { EtaExtras, EtaWindow } from '../components/EtaWindow';
import { ModelDialog } from '../components/ModelDialog';
import { RestartDemo } from '../components/RestartDemo';
import { Loading, Problem } from '../ui/Band';
import { TrainArt, WagonIcon, wagonKind } from '../ui/TrainArt';
import { prefersStill } from '../ui/motion';
import { toast } from '../ui/toast';
import { triggerSimulationTick, injectSimulationHalt, updateSimulationSpeed } from '../api/simulation';
import { buildLine, city, stops } from '../map/line';
import { clock, corridor, describe } from '../lib/format';

interface Props {
  token: string;
  canControl: boolean;
}

type Show = 'all' | 'ontime' | 'late' | 'stopped';
const TOUR_STEP = 5000;

const km = (n: number) => `${Math.round(n).toLocaleString('en-IN')} km`;
const group = (t: MapTrain): Show => {
  const d = describe(t.marker.status, t.marker.delay_minutes);
  return d.stopped ? 'stopped' : d.tone === 'good' ? 'ontime' : 'late';
};

/** The whole trip as a list of stations: behind, next and still to come. */
const Journey: React.FC<{ train: MapTrain; onStation: (code: string) => void }> = ({ train, onStation }) => {
  const { list, next } = stops(train.line, train.km);
  return (
    <ol className="trip" aria-label="Stations on this line">
      {list.map((s) => (
        <li key={s.code} className={s.away <= 0 ? 'is-past' : s === next ? 'is-next' : ''}>
          <button type="button" onClick={() => onStation(s.code)}>{city(s)}</button>
          <span>{s.away <= 0 ? 'Passed' : s === next ? `Next, ${km(s.away)}` : km(s.away)}</span>
        </li>
      ))}
    </ol>
  );
};

export const LiveTrackingPage: React.FC<Props> = ({ token, canControl }) => {
  const { markers, routes, loading, error, refetch } = useTrackingMap(token);
  const [params] = useSearchParams();
  const [selectedId, setSelectedId] = useState<number | null>(Number(params.get('train')) || null);
  const [stationCode, setStationCode] = useState<string | null>(null);
  const [show, setShow] = useState<Show>('all');
  const [follow, setFollow] = useState(false);
  const [tour, setTour] = useState<number[] | null>(null);
  const [isSimulating, setIsSimulating] = useState<boolean>(true);
  const [showModel, setShowModel] = useState<boolean>(false);
  const [foggy, setFoggy] = useState<Set<number>>(new Set());
  const list = useRef<HTMLUListElement>(null);

  // Each pass moves every train on the server, then loads the new positions. The
  // map glides the trains between them. It waits for the last answer, so a slow server
  // is never sent a pile of requests, and it rests while the tab is hidden.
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

  // The corridors never move, so their shape is worked out once.
  const routeKey = routes.map((r) => r.id).join();
  const lines = useMemo(() => routes.filter((r) => r.stations.length > 1).map(buildLine), [routeKey]);

  const trains = useMemo(() => markers.flatMap((marker): MapTrain[] => {
    const line = lines.find((l) => l.name === marker.route_name) ?? lines[0];
    if (!line) return [];
    const t = { marker, line, km: (line.total * marker.progress_pct) / 100, dim: false };
    return [{ ...t, dim: show !== 'all' && group(t) !== show }];
  }), [markers, lines, show]);

  const pick = useCallback((id: number | null) => {
    setTour(null);
    setFollow(false);
    setStationCode(null);
    setSelectedId(id);
  }, []);
  const pickStation = useCallback((code: string | null) => {
    setTour(null);
    setFollow(false);
    setSelectedId(null);
    setStationCode(code);
  }, []);
  const dragged = useCallback(() => { setFollow(false); setTour(null); }, []);

  // The tour visits each train in turn, then shows the whole map again.
  useEffect(() => {
    if (!tour) return;
    if (!tour.length) { setTour(null); setSelectedId(null); return; }
    setSelectedId(tour[0]);
    const id = window.setTimeout(() => setTour(tour.slice(1)), TOUR_STEP);
    return () => clearTimeout(id);
  }, [tour]);

  useEffect(() => {
    const item = list.current?.querySelector('[aria-expanded="true"]');
    if (!item) return;
    // On a phone the open train moves to the top of the list, right under the map.
    const phone = window.matchMedia('(max-width: 760px)').matches;
    (phone ? document.querySelector('.map') : item)?.scrollIntoView({ block: phone ? 'start' : 'nearest', behavior: prefersStill() ? 'auto' : 'smooth' });
  }, [selectedId]);

  const selected = trains.find((t) => t.marker.journey_id === selectedId);
  const station = lines.flatMap((l) => l.stations).find((s) => s.code === stationCode);

  const hold = async ({ marker }: MapTrain) => {
    try {
      await injectSimulationHalt(marker.journey_id, 25, 'Signal delay');
      refetch();
      toast(`${marker.rake_number} is now held at a signal. Clear it on the Stops page.`);
    } catch {
      toast(`${marker.rake_number} could not be held. Try again.`, true);
    }
  };

  const toggleFog = async ({ marker }: MapTrain) => {
    const id = marker.journey_id, clearing = foggy.has(id);
    try {
      await updateSimulationSpeed(id, clearing ? 75 : 35, clearing ? 1 : 1.35);
      setFoggy((old) => { const all = new Set(old); clearing ? all.delete(id) : all.add(id); return all; });
      refetch();
      toast(clearing ? `Fog cleared. ${marker.rake_number} is back to 75 km/h.` : `${marker.rake_number} slowed to 35 km/h in fog.`);
    } catch {
      toast('The weather could not be changed. Try again.', true);
    }
  };

  if (loading) return <Loading text="Finding the trains" />;
  if (!routes.length && error) return <Problem text={error} onRetry={refetch} />;

  const count = (s: Show) => (s === 'all' ? trains.length : trains.filter((t) => group(t) === s).length);
  const shown = trains.filter((t) => !t.dim);

  return (
    <>
      <div className="headline">
        <div>
          <h1>Map</h1>
          <p>{canControl ? (isSimulating ? 'Sample trains are moving at demo speed.' : 'Trains are paused.') : 'Sample trains, updated every 15 seconds.'} <button type="button" className="link" onClick={() => setShowModel(true)}>How arrival times are predicted</button></p>
        </div>
        <div className="row">
          {trains.length > 0 && (
            <button type="button" className="btn btn--amber" onClick={() => { setStationCode(null); setFollow(false); setShow('all'); tour ? setTour(null) : setTour(trains.map((t) => t.marker.journey_id)); }}>
              {tour ? <Square aria-hidden="true" /> : <Sparkles aria-hidden="true" />}{tour ? 'Stop tour' : 'Take a tour'}
            </button>
          )}
          {canControl && (
            <>
              <button type="button" className="btn btn--line" onClick={() => setIsSimulating(!isSimulating)}>
                {isSimulating ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}{isSimulating ? 'Pause trains' : 'Move trains'}
              </button>
              <RestartDemo onDone={refetch} />
            </>
          )}
        </div>
      </div>
      {error && <Problem text={`${error} What you see may be out of date.`} onRetry={refetch} />}

      <div className="track">
        <LiveTrackingMap trains={trains} lines={lines} selectedId={selectedId} stationCode={stationCode} foggy={foggy} follow={follow} onSelect={pick} onStation={pickStation} onDrag={dragged} />

        <section className="track__side" aria-label="Trains on the map">
          <div className="key" role="group" aria-label="Which trains to show">
            {([['all', 'All'], ['ontime', 'On time'], ['late', 'Late'], ['stopped', 'Stopped']] as [Show, string][]).map(([k, label]) => (
              <button key={k} type="button" className={`key--${k}`} aria-pressed={show === k} onClick={() => setShow(k)}>{k !== 'all' && <i aria-hidden="true" />}{label} <span>{count(k)}</span></button>
            ))}
          </div>

          {station && (
            <div className="stop" key={station.code}>
              <button type="button" className="stop__close" aria-label="Close station" onClick={() => setStationCode(null)}><X aria-hidden="true" /></button>
              <h2>{city(station)}</h2>
              <p>{station.name}</p>
              {(() => {
                const coming = trains
                  .map((t) => ({ t, away: (t.line.stations.find((s) => s.code === station.code)?.cumulative_km ?? -1) - t.km }))
                  .filter((c) => c.away > 0).sort((a, b) => a.away - b.away);
                return coming.length ? (
                  <ul>{coming.map(({ t, away }) => (
                    <li key={t.marker.journey_id}><button type="button" onClick={() => pick(t.marker.journey_id)}><WagonIcon kind={wagonKind(t.marker.rake_number)} /><span><b>{t.marker.commodity}</b>{km(away)} away</span></button></li>
                  ))}</ul>
                ) : <p>No train is on its way here now.</p>;
              })()}
            </div>
          )}

          {trains.length === 0 && <div className="empty"><p>Every train has arrived.{canControl ? ' Press Restart demo to send them out again.' : ''}</p></div>}
          {trains.length > 0 && shown.length === 0 && <div className="empty"><p>No train is {show === 'ontime' ? 'on time' : show} right now.</p></div>}
          <ul ref={list} className="tlist">
            {trains.filter((t) => !t.dim || t === selected).map((t) => {
              const m = t.marker, d = describe(m.status, m.delay_minutes), on = t === selected, kind = wagonKind(m.rake_number);
              const { next } = stops(t.line, t.km);
              return (
                <li key={m.journey_id} className={on ? 'is-on' : ''}>
                  <button type="button" aria-expanded={on} onClick={() => pick(on ? null : m.journey_id)}>
                    <WagonIcon kind={kind} />
                    <span><b>{m.commodity}</b>{m.rake_number}</span>
                    <span className={`tag tone-${d.tone}`}>{d.label}</span>
                  </button>
                  {on && (
                    <div className="track__more">
                      <div className="run" style={{ '--p': m.progress_pct / 100 } as React.CSSProperties}><TrainArt kinds={Array(3).fill(kind)} moving={!d.stopped} /><span className={`run__signal tone-${d.stopped ? 'bad' : 'good'}`} aria-hidden="true" /></div>
                      <p className="track__now">{d.stopped ? <>Stopped{next && <> before {city(next)}</>}{m.active_halt_reason && <>: {m.active_halt_reason}</>}</> : next ? <>Heading for {city(next)}, {km(next.away)} away</> : 'Arriving now'}</p>
                      <p className="track__eta"><span>Now expected</span><b>{clock(m.predicted_eta)}</b></p>
                      <EtaWindow train={m as typeof m & EtaExtras} />
                      <div className="row">
                        <button type="button" className="btn btn--line btn--small" aria-pressed={follow} onClick={() => setFollow(!follow)}><LocateFixed aria-hidden="true" />{follow ? 'Stop following' : 'Ride along'}</button>
                        {canControl && !d.stopped && <button type="button" className="btn btn--line btn--small" onClick={() => hold(t)}><Hand aria-hidden="true" />Hold 25 min</button>}
                        {canControl && <button type="button" className="btn btn--line btn--small" aria-pressed={foggy.has(m.journey_id)} onClick={() => toggleFog(t)}><CloudFog aria-hidden="true" />{foggy.has(m.journey_id) ? 'Clear fog' : 'Add fog'}</button>}
                      </div>
                      <h3>{corridor(m.route_name).name}</h3>
                      <Journey train={t} onStation={pickStation} />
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
