import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useDemoClock } from '../hooks/useDemoClock';
import { useTrackingMap } from '../hooks/useTrackingMap';
import { CorridorStrip } from '../components/CorridorStrip';
import type { EtaExtras } from '../components/EtaWindow';
import { ArrivalSlip } from '../components/ArrivalSlip';
import { RestartDemo } from '../components/RestartDemo';
import { Band, Loading, Problem } from '../ui/Band';
import { Choices, Count, spot } from '../ui/motion';
import { TrainArt, wagonKind } from '../ui/TrainArt';
import { clock, describe } from '../lib/format';

export interface DashboardCard extends EtaExtras {
  journey_id: number;
  rake_number: string;
  loco_type?: string;
  wagon_type?: string;
  commodity: string;
  shipper_name?: string;
  origin_yard?: string;
  destination_yard?: string;
  route_name: string;
  current_station: string;
  status: string;
  halt_reason?: string | null;
  progress_pct: number;
  scheduled_arrival: string;
  predicted_eta: string;
  delay_minutes: number;
}

interface DashboardData {
  role: string;
  total_journeys: number;
  delayed_count: number;
  cards: DashboardCard[];
}

interface Props { token: string; canControl: boolean }

type Show = 'all' | 'ontime' | 'late' | 'stopped';

const group = (c: DashboardCard): Show => {
  const d = describe(c.status, c.delay_minutes);
  return d.stopped ? 'stopped' : d.tone === 'good' ? 'ontime' : 'late';
};

const TrainCard: React.FC<{ card: DashboardCard; onOpen: () => void }> = ({ card, onOpen }) => {
  const d = describe(card.status, card.delay_minutes);
  return (
    <li className="tcard" onPointerMove={spot}>
      <div className="tcard__head">
        <div>
          <h3><button type="button" onClick={onOpen} aria-haspopup="dialog">{card.rake_number}</button></h3>
          <p>{card.commodity}</p>
        </div>
        <span className={`tag tone-${d.tone}`}>{d.label}</span>
      </div>
      <div className="run" style={{ '--p': card.progress_pct / 100 } as React.CSSProperties}>
        <TrainArt kinds={Array(3).fill(wagonKind(card.rake_number))} moving={!d.stopped} />
        <span className={`run__signal tone-${d.stopped ? 'bad' : 'good'}`} aria-hidden="true" />
      </div>
      <div className="tcard__ends"><span>{card.origin_yard}</span><span>{card.destination_yard}</span></div>
      <dl className="tcard__facts">
        <div><dt>Now expected</dt><dd className="tcard__eta">{clock(card.predicted_eta)}</dd></div>
        <div><dt>Planned</dt><dd>{clock(card.scheduled_arrival)}</dd></div>
        <div><dt>Near</dt><dd>{card.current_station}</dd></div>
      </dl>
      {card.halt_reason && <p className="tcard__why">Stopped for: {card.halt_reason}</p>}
    </li>
  );
};

export const DashboardPage: React.FC<Props> = ({ token, canControl }) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState<Show>('all');
  const [find, setFind] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);
  const { routes } = useTrackingMap(token);

  const load = useCallback(async () => {
    try {
      const res = await axios.get<DashboardData>('/api/dashboard', { headers: { Authorization: `Bearer ${token}` } });
      setData(res.data);
      setError(null);
    } catch (err) {
      console.error('Dashboard request failed:', err);
      setError('Train data could not be loaded. Check your connection, then try again.');
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);
  useDemoClock(data !== null, load, 2200);

  if (!data) return error ? <Problem text={error} onRetry={load} /> : <Loading text="Loading your trains" />;

  const stopped = data.cards.filter((c) => group(c) === 'stopped').length;
  const onTime = Math.max(0, data.total_journeys - data.delayed_count - stopped);
  const words = find.trim().toLowerCase();
  const cards = data.cards
    .filter((c) => show === 'all' || group(c) === show)
    .filter((c) => !words || [c.rake_number, c.commodity, c.shipper_name, c.origin_yard, c.destination_yard, c.current_station].some((v) => v?.toLowerCase().includes(words)))
    .sort((a, b) => b.delay_minutes - a.delay_minutes);
  const open = data.cards.find((c) => c.journey_id === openId);
  const running = routes.map((r) => ({ route: r, trains: data.cards.filter((c) => c.route_name === r.corridor_name) })).filter((r) => r.trains.length);

  return (
    <>
      <Band
        title={<><Count value={data.total_journeys} /> {data.total_journeys === 1 ? 'train' : 'trains'} on the line</>}
        lead="Press any train to see its arrival slip. These are sample trains, moving at demo speed."
        action={<Link className="btn btn--amber" to="/tracking">Open the map</Link>}
      >
        {running.map((r) => <CorridorStrip key={r.route.id} route={r.route} trains={r.trains} onPick={setOpenId} />)}
      </Band>

      {error && <Problem text={`${error} What you see may be out of date.`} onRetry={load} />}

      {data.cards.length === 0 ? (
        <div className="empty">
          <h2>Every train has arrived</h2>
          <p>{canControl ? 'Restart the demo to send the sample trains out again.' : 'New trains appear here as soon as they leave.'}</p>
          {canControl && <RestartDemo onDone={load} className="btn btn--amber" />}
        </div>
      ) : (
        <>
          <div className="tools">
            <Choices<Show>
              label="Which trains to show"
              value={show}
              onChange={setShow}
              options={[
                { key: 'all', label: 'All', count: data.total_journeys },
                { key: 'ontime', label: 'On time', count: onTime },
                { key: 'late', label: 'Late', count: data.delayed_count },
                { key: 'stopped', label: 'Stopped', count: stopped },
              ]}
            />
            <label className="search">
              <Search aria-hidden="true" />
              <span className="sr">Find a train</span>
              <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Train, cargo or place" />
            </label>
          </div>
          {cards.length ? (
            <ul className="tcards">{cards.map((c) => <TrainCard key={c.journey_id} card={c} onOpen={() => setOpenId(c.journey_id)} />)}</ul>
          ) : (
            <div className="empty">
              <p>No train matches. Clear the search or choose All.</p>
              <button type="button" className="btn btn--line" onClick={() => { setShow('all'); setFind(''); }}>Show all trains</button>
            </div>
          )}
        </>
      )}
      {open && <ArrivalSlip train={open} onClose={() => setOpenId(null)} />}
    </>
  );
};
