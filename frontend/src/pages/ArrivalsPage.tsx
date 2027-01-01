import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Arrivals, ArrivalTrain, askWhatIf, Conditions, fetchArrivals, WhatIf } from '../api/arrivals';
import { HowItLearns } from '../components/HowItLearns';
import { ModelDialog } from '../components/ModelDialog';
import { both, clock, describe, duration, parseTime } from '../lib/format';
import { Band, Loading, Problem } from '../ui/Band';
import { Choices } from '../ui/motion';
import './arrivals.css';

const HOUR = 3_600_000;
const ms = (iso: string) => parseTime(iso).getTime();
const css = (vars: Record<string, string | number>) => vars as React.CSSProperties;
const change = (minutes: number) => (minutes < 0 ? `${duration(-minutes)} made up` : `${duration(minutes)} lost`);

/** One time line for every train, from now to the last likely arrival. */
function useScale(trains: ArrivalTrain[]) {
  return useMemo(() => {
    const start = Date.now();
    const last = Math.max(start + 2 * HOUR, ...trains.flatMap((t) => [ms(t.eta_high ?? t.predicted_eta), ms(t.scheduled_arrival)]));
    const end = last + (last - start) * 0.03;
    const step = [1, 2, 3, 4, 6, 12].find((h) => (end - start) / (h * HOUR) <= 7) ?? 24;
    const first = new Date(start);
    first.setMinutes(0, 0, 0);
    first.setHours(Math.ceil((first.getHours() + 1) / step) * step);
    const ticks: number[] = [];
    for (let t = first.getTime(); t < end; t += step * HOUR) ticks.push(t);
    return { ticks, at: (iso: string | number) => `${Math.min(100, Math.max(0, (((typeof iso === 'number' ? iso : ms(iso)) - start) / (end - start)) * 100))}%` };
  }, [trains]);
}

const tickLabel = (t: number) => {
  const d = new Date(t);
  return d.getHours() === 0 ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : d.toLocaleTimeString('en-IN', { hour: 'numeric', hour12: true });
};

const Reasons: React.FC<{ train: ArrivalTrain }> = ({ train }) => {
  const rows = train.eta_reasons ?? [];
  const top = Math.max(1, ...rows.map((r) => Math.abs(r.minutes)));
  const total = rows.reduce((sum, r) => sum + r.minutes, 0);
  return (
    <section className="panel">
      <h2>Why this time</h2>
      <p>{total > 0 ? `${duration(total)} behind the plan.` : total < 0 ? `${duration(-total)} ahead of the plan.` : 'Exactly as planned.'} Each bar shows what one thing adds or takes away.</p>
      <ul className="why">
        {rows.map((r) => (
          <li key={r.label} data-made-up={r.minutes < 0}>
            <span>{r.label}</span>
            <i aria-hidden="true"><em style={css({ '--w': Math.abs(r.minutes) / top })} /></i>
            <b>{change(r.minutes)}</b>
          </li>
        ))}
      </ul>
    </section>
  );
};

const Slider: React.FC<{ label: string; shown: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }> = ({ label, shown, value, min, max, step, onChange }) => (
  <label className="dial">
    <span>{label}<b>{shown}</b></span>
    <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={shown} onChange={(e) => onChange(Number(e.target.value))} />
  </label>
);

const weather = (v: number) => (v < 1.05 ? 'Clear' : v < 1.2 ? 'Rain or mist' : v < 1.35 ? 'Heavy rain or fog' : 'Very thick fog');

const Try: React.FC<{ train: ArrivalTrain }> = ({ train }) => {
  const now = (): Conditions => ({ stop_minutes: 0, speed_kmh: train.speed_kmph > 0 ? Math.max(15, Math.round(train.speed_kmph)) : 58, bad_weather: train.bad_weather });
  const [set, setSet] = useState<Conditions>(now);
  const [answer, setAnswer] = useState<WhatIf | null>(null);
  const [failed, setFailed] = useState(false);

  // Only the newest question counts: an older answer that comes back late is dropped.
  useEffect(() => {
    let current = true;
    const wait = setTimeout(() => {
      askWhatIf(train.journey_id, set).then((a) => { if (current) { setAnswer(a); setFailed(false); } }).catch(() => current && setFailed(true));
    }, 200);
    return () => { current = false; clearTimeout(wait); };
  }, [train.journey_id, set]);

  const put = (part: Partial<Conditions>) => setSet((s) => ({ ...s, ...part }));
  return (
    <section className="panel">
      <h2>What if?</h2>
      <p>Move the sliders and the model works out the arrival again. {train.speed_kmph > 0 ? '' : 'This train is stopped, so the answer is for setting off now. '}Nothing is saved.</p>
      <Slider label="Another stop" shown={set.stop_minutes ? duration(set.stop_minutes) : 'None'} value={set.stop_minutes} min={0} max={240} step={15} onChange={(v) => put({ stop_minutes: v })} />
      <Slider label="Speed" shown={`${set.speed_kmh} km/h`} value={set.speed_kmh} min={15} max={90} step={1} onChange={(v) => put({ speed_kmh: v })} />
      <Slider label="Weather" shown={weather(set.bad_weather)} value={set.bad_weather} min={1} max={1.5} step={0.05} onChange={(v) => put({ bad_weather: v })} />
      {failed ? <p className="problem" role="alert">The answer could not be loaded. Move a slider to try again.</p> : answer && (
        <p className="answer" aria-live="polite">
          <strong>{clock(answer.predicted_eta)}</strong>
          <span>Between {both(answer.eta_low, answer.eta_high)}. Chance of being late: {answer.late_chance}%.</span>
        </p>
      )}
      <button type="button" className="link" onClick={() => setSet(now())}>Put the sliders back</button>
    </section>
  );
};

export default function ArrivalsPage() {
  const [data, setData] = useState<Arrivals | null>(null);
  const [failed, setFailed] = useState(false);
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'learn' ? 'learn' : 'trains';
  const picked = Number(params.get('train')) || null;
  const go = (next: { tab?: string; train?: number }) => setParams((old) => {
    const p = new URLSearchParams(old);
    if (next.tab) p.set('tab', next.tab);
    if (next.train) p.set('train', String(next.train));
    return p;
  }, { replace: true });
  const setPicked = (id: number) => go({ train: id });
  const [showModel, setShowModel] = useState(false);

  const load = useCallback(() => {
    fetchArrivals().then((d) => { setData(d); setFailed(false); }).catch(() => setFailed(true));
  }, []);
  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [load]);

  const trains = data?.trains ?? [];
  const { ticks, at } = useScale(trains);
  const train = trains.find((t) => t.journey_id === picked) ?? trains[0];

  return (
    <>
      <Band
        title="Arrivals"
        lead="When each sample train should arrive, how sure the model is, and why."
        action={<button type="button" className="btn btn--amber" onClick={() => setShowModel(true)}>How good is it?</button>}
      />
      <div className="tools">
        <Choices<'trains' | 'learn'> label="What to show" value={tab} onChange={(t) => go({ tab: t })} options={[{ key: 'trains', label: 'Trains' }, { key: 'learn', label: 'How it learns' }]} />
      </div>
      {tab === 'learn' && data && <HowItLearns trains={trains} train={train} onPick={setPicked} />}
      {failed && <Problem text="Arrivals could not be loaded. Check your connection, then try again." onRetry={load} />}
      {!data && !failed && <Loading text="Working out the arrivals" />}
      {data && !data.model_ready && <p className="note">The prediction model is not available, so only simple expected times are shown.</p>}
      {tab === 'trains' && data && !trains.length && <div className="empty"><h2>No trains on the way</h2><p>Arrivals appear here when a train is running.</p></div>}

      {tab === 'trains' && data && trains.length > 0 && (
        <>
          {data.close_arrivals.length > 0 && (
            <section className="panel close">
              <h2>Likely to arrive close together</h2>
              <ul>
                {data.close_arrivals.map((c) => (
                  <li key={c.journey_ids.join()}>
                    <b className="close__chance">{c.chance}%</b>
                    <span><b>{c.trains[0]} and {c.trains[1]}</b>chance of reaching {c.place} within {c.within_hours} hours of each other, around {both(c.first_eta, c.second_eta)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="panel">
            <h2>Arrival windows</h2>
            <ul className="windowkey">
              <li><i className="windowkey__window" />Arrives here about 8 times in 10</li>
              <li><i className="windowkey__likely" />Most likely time</li>
              <li><i className="windowkey__plan" />Planned time</li>
            </ul>
            <div className="line">
              <div className="line__hours" aria-hidden="true">
                <div>{ticks.map((t) => <span key={t} style={css({ left: at(t) })}>{tickLabel(t)}</span>)}</div>
              </div>
              <ul>
                {trains.map((t) => {
                  const d = describe(t.status, t.delay_minutes);
                  const windowText = t.eta_low && t.eta_high ? `between ${both(t.eta_low, t.eta_high)}` : '';
                  return (
                    <li key={t.journey_id}>
                      <button type="button" aria-pressed={t === train} onClick={() => setPicked(t.journey_id)}
                        aria-label={`${t.rake_number} to ${t.destination}: most likely ${clock(t.predicted_eta)} ${windowText}. Planned ${clock(t.scheduled_arrival)}. ${d.label}.`}>
                        <span className="line__who"><b>{t.rake_number}</b><small>{t.destination}, {Math.round(t.km_left)}&nbsp;km</small></span>
                        <span className="line__track">
                          {ticks.map((k) => <i key={k} className="line__tick" style={css({ left: at(k) })} />)}
                          {t.eta_low && t.eta_high && <i className="line__window" style={css({ left: at(t.eta_low), right: `calc(100% - ${at(t.eta_high)})` })} />}
                          <i className="line__plan" style={css({ left: at(t.scheduled_arrival) })} />
                          <i className="line__likely" style={css({ left: at(t.predicted_eta) })} />
                        </span>
                        <span className="line__time"><b>{clock(t.predicted_eta)}</b><small>{t.late_chance != null ? `${t.late_chance}% chance of being late` : d.label}</small></span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
            <p className="muted small">Late means more than {data.late_after_minutes} minutes after the planned time. These are sample trains, and the model learned from computer-made trips.</p>
          </section>

          {train && data.model_ready && (
            <div className="chosen" key={train.journey_id}>
              <div className="headline">
                <div>
                  <h2>{train.rake_number}, {train.commodity}</h2>
                  <p>Planned {clock(train.scheduled_arrival)}. Most likely {clock(train.predicted_eta)}{train.eta_low && train.eta_high && `, between ${both(train.eta_low, train.eta_high)}`}.</p>
                </div>
                <Link className="btn btn--line" to={`/tracking?train=${train.journey_id}`}>Show on map</Link>
              </div>
              <div className="two"><Reasons train={train} /><Try train={train} /></div>
            </div>
          )}
        </>
      )}
      {showModel && <ModelDialog onClose={() => setShowModel(false)} />}
    </>
  );
}
