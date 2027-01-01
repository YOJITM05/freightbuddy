import React, { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { ArrivalTrain, fetchForest, fetchLearning, ForestVote, LearningCard, Spread } from '../api/arrivals';
import { Loading, Problem } from '../ui/Band';
import { Bars } from '../ui/Bars';
import { duration } from '../lib/format';

const css = (vars: Record<string, string | number>) => vars as React.CSSProperties;
const lateness = (m: number) => (Math.round(m) === 0 ? 'on time' : m < 0 ? `${duration(-m)} early` : `${duration(m)} late`);
const short = (m: number) => {
  if (m === 0) return 'On time';
  const h = Math.floor(Math.abs(m) / 60), rest = Math.abs(m) % 60;
  return `${m < 0 ? '−' : '+'}${h ? `${h}${rest ? `:${String(rest).padStart(2, '0')}` : ''} h` : `${rest} min`}`;
};
const range = (from: number, to: number) => (from >= 0 ? `${from} to ${to} min late` : to <= 0 ? `${-to} to ${-from} min early` : `${-from} min early to ${to} min late`);

/** Bars for how often each value comes up, with the mean and median marked and the fullest bar (the mode) in full colour. */
const Histogram: React.FC<{ label: string; bins: Spread['bins']; mean: number; median: number; modeFrom: number; of: string; top?: number; openEnds?: boolean }> = ({ label, bins, mean, median, modeFrom, of, top, openEnds }) => {
  const low = bins[0].from, high = bins[bins.length - 1].to;
  const most = top ?? Math.max(...bins.map((b) => b.count), 1);
  const at = (v: number) => `${Math.min(100, Math.max(0, ((v - low) / (high - low)) * 100))}%`;
  const step = [15, 30, 60, 120].find((s) => (high - low) / s <= 6) ?? 240;
  const ticks: number[] = [];
  for (let t = Math.ceil(low / step) * step; t < high; t += step) ticks.push(t);
  const say = (b: Spread['bins'][0], i: number) => (openEnds && i === 0 ? `${duration(-b.to)} early or more` : openEnds && i === bins.length - 1 ? `${duration(b.from)} late or more` : range(b.from, b.to));
  return (
    <figure className="hist" aria-label={`${label}. Mean ${lateness(mean)}, median ${lateness(median)}, most often ${range(modeFrom, modeFrom + 15)}.`}>
      <div className="hist__plot">
        {[{ name: 'Mean', v: mean }, { name: 'Median', v: median }].map((m) => (
          <span key={m.name} className={`hist__mark hist__mark--${m.name.toLowerCase()}`} data-flip={m.v === Math.min(mean, median) && mean !== median} style={css({ left: at(m.v) })}><b>{m.name}</b></span>
        ))}
        {bins.map((b, i) => (
          <span key={b.from} className="hist__bar" data-mode={b.from === modeFrom && b.count > 0} style={css({ '--h': b.count / most })}>
            <i /><em>{b.count.toLocaleString('en-IN')} {of}, {say(b, i)}</em>
          </span>
        ))}
      </div>
      <div className="hist__axis" aria-hidden="true">{ticks.map((t) => <span key={t} style={css({ left: at(t) })}>{short(t)}</span>)}</div>
    </figure>
  );
};

const Numbers: React.FC<{ s: Pick<Spread, 'mean' | 'median' | 'mode_from' | 'mode_to' | 'variance' | 'std'> }> = ({ s }) => (
  <dl className="figures figures--5">
    <div><dt>Mean</dt><dd>{lateness(s.mean)}</dd></div>
    <div><dt>Median</dt><dd>{lateness(s.median)}</dd></div>
    <div><dt>Mode</dt><dd>{range(s.mode_from, s.mode_to)}</dd></div>
    <div><dt>Variance</dt><dd>{Math.round(s.variance).toLocaleString('en-IN')} min²</dd></div>
    <div><dt>Standard deviation</dt><dd>{duration(s.std)}</dd></div>
  </dl>
);

/** The same sums as the server, for the first few trees only, so that the slider answers at once. */
function summarise(votes: number[], bins: Spread['bins']) {
  const n = votes.length, sorted = [...votes].sort((a, b) => a - b);
  const mean = votes.reduce((a, b) => a + b, 0) / n;
  const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const variance = votes.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
  const counted = bins.map((b) => ({ ...b, count: votes.filter((v) => v >= b.from && v < b.to).length }));
  const mode = counted.reduce((a, b) => (b.count > a.count ? b : a));
  return { mean, median, variance, std: Math.sqrt(variance), mode_from: mode.from, mode_to: mode.to, bins: counted };
}

const fact = (q: ForestVote['questions'][0], v: number) => `${v.toLocaleString('en-IN', { maximumFractionDigits: q.unit ? 0 : 2 })}${q.unit && ` ${q.unit}`}`;
const WHOLE = new Set(['Month', 'Hour of the day', 'Kind of stop']); // counted in whole numbers, so "6.5 or less" means 6 or less
const YES_NO: Record<string, [string, string, string]> = {
  'Eastern corridor': ['Is it on the Western corridor?', 'Western corridor', 'Eastern corridor'],
  Stopped: ['Is it moving?', 'moving', 'stopped'],
};

const Vote: React.FC<{ train: ArrivalTrain }> = ({ train }) => {
  const [data, setData] = useState<ForestVote | null>(null);
  const [failed, setFailed] = useState(false);
  const [asked, setAsked] = useState(100);
  const [playing, setPlaying] = useState(false);

  const load = () => { setFailed(false); fetchForest(train.journey_id).then((d) => { setData(d); setAsked(d.votes.length); }).catch(() => setFailed(true)); };
  useEffect(load, [train.journey_id]);

  const all = data?.votes.length ?? 100;
  useEffect(() => {
    if (!playing) return;
    if (asked >= all) { setPlaying(false); return; }
    const next = setTimeout(() => setAsked((n) => Math.min(all, n + (n < 10 ? 1 : 3))), asked < 10 ? 260 : 90);
    return () => clearTimeout(next);
  }, [playing, asked, all]);

  if (failed) return <Problem text="The forest's answers could not be loaded. Check your connection, then try again." onRetry={load} />;
  if (!data) return <Loading text="Asking the trees" />;
  const s = summarise(data.votes.slice(0, asked), data.summary.bins);
  return (
    <>
      <section className="panel">
        <h2>2. One tree asks questions</h2>
        <p>A decision tree is a list of yes or no questions that it worked out from the trips. This is the path of {train.rake_number} through the first tree of the forest.</p>
        <ol className="asks">
          {data.questions.map((q, i) => {
            const plain = YES_NO[q.label];
            return (
              <li key={i} style={css({ '--i': i })}>
                <span>{plain ? plain[0] : `${q.label}: ${fact(q, WHOLE.has(q.label) ? Math.floor(q.limit) : q.limit)} or less?`}</span>
                <b>{q.yes ? 'Yes' : 'No'}</b>
                <small>{plain ? plain[q.yes ? 1 : 2] : `it is ${fact(q, q.value)}`}</small>
              </li>
            );
          })}
          <li className="asks__end"><span>This tree's answer</span><b>{lateness(data.votes[0])}</b></li>
        </ol>
      </section>

      <section className="panel">
        <h2>3. A hundred trees vote</h2>
        <p>Each tree studied a different random mix of the trips, so each gives a slightly different answer. The random forest takes the <b>mean</b> of them all.</p>
        <div className="vote">
          <button type="button" className="btn btn--amber" onClick={() => { setAsked(1); setPlaying(true); }} disabled={playing}><Play aria-hidden="true" />Let the trees vote</button>
          <label className="dial"><span>Trees asked<b>{asked}</b></span>
            <input type="range" min={1} max={all} value={asked} onChange={(e) => { setPlaying(false); setAsked(Number(e.target.value)); }} /></label>
        </div>
        <Histogram label={`Answers of ${asked} trees for ${train.rake_number}`} bins={s.bins} mean={s.mean} median={s.median} modeFrom={s.mode_from} of={asked === 1 ? 'tree' : 'trees'} top={Math.max(...data.summary.bins.map((b) => b.count), 1)} />
        <Numbers s={s} />
        <p>The forest says <b>{lateness(s.mean)}</b>{data.main_model_min != null && <>. The model on the Trains tab says <b>{lateness(data.main_model_min)}</b>{s.mean > data.main_model_min + 5 && ", because it aims for the median, which a few very late trips can't pull up"}</>}.</p>
        <p className="muted small">A small variance means that the trees agree. It does not mean that the train will arrive exactly then: the arrival window on the Trains tab is the honest range.</p>
      </section>
    </>
  );
};

export const HowItLearns: React.FC<{ trains: ArrivalTrain[]; train?: ArrivalTrain; onPick: (id: number) => void }> = ({ trains, train, onPick }) => {
  const [card, setCard] = useState<LearningCard | null>(null);
  const [failed, setFailed] = useState(false);
  const load = () => { setFailed(false); fetchLearning().then(setCard).catch(() => setFailed(true)); };
  useEffect(load, []);

  if (failed) return <Problem text="This page could not be loaded. Check your connection, then try again." onRetry={load} />;
  if (!card) return <Loading text="Loading what the model learned" />;
  const d = card.delays;
  const find = (name: string) => card.compared.find((c) => c.name === name);
  const main = find('Gradient boosting'), forest = find('Random forest');
  const mainWins = !!main && !!forest && main.average_miss_min <= forest.average_miss_min;
  return (
    <div className="pane learns">
      {card.simulated && <p className="note">The trips were made by a computer program, because no real trips have been recorded yet. The methods are real. The scores say nothing yet about real trains.</p>}

      <section className="panel">
        <h2>1. Look at the trips first</h2>
        <p>How late {d.count.toLocaleString('en-IN')} trains were at the end of their trip. The two end bars hold everything beyond the chart.</p>
        <Histogram label="Delay on arrival of the trips the model learned from" bins={d.bins} mean={d.mean} median={d.median} modeFrom={d.mode_from} of="trips" openEnds />
        <Numbers s={d} />
        <dl className="words">
          <div><dt>Mean</dt><dd>All delays added up, divided by the number of trips. A few very late trains pull it up.</dd></div>
          <div><dt>Median</dt><dd>The trip in the middle: half arrived earlier, half later. A few very late trains hardly move it.</dd></div>
          <div><dt>Mode</dt><dd>What happens most often. Minutes hardly ever repeat exactly, so this is the fullest quarter of an hour, in full colour.</dd></div>
          <div><dt>Variance</dt><dd>How far trips are from the mean, squared and averaged. Its square root, the standard deviation, is in minutes: {d.within_one_std_pct}% of trips are within {duration(d.std)} of the mean.</dd></div>
        </dl>
        {d.mean > d.median && <p><b>What this tells us:</b> the mean is {duration(d.mean - d.median)} above the median, so most trains do fairly well and a few are extremely late. A single average would mislead people, so FreightBuddy shows a likely time and a window.</p>}
      </section>

      {trains.length > 0 && train && (
        <>
          <label className="pick"><span>Follow a train</span>
            <select value={train.journey_id} onChange={(e) => onPick(Number(e.target.value))}>{trains.map((t) => <option key={t.journey_id} value={t.journey_id}>{t.rake_number}, {t.commodity}</option>)}</select>
          </label>
          <Vote key={train.journey_id} train={train} />
        </>
      )}

      <section className="panel">
        <h2>4. Test them on trips they never saw</h2>
        <p>Every method got the same {card.rows.test.toLocaleString('en-IN')} moments from the newest trips.</p>
        <div className="scroll" tabIndex={0} role="region" aria-label="Methods compared">
          <table>
            <thead><tr><th scope="col">Method</th><th scope="col">Average miss</th><th scope="col">When big misses count more (RMSE)</th><th scope="col">Variance explained (R²)</th></tr></thead>
            <tbody>{card.compared.map((c) => (
              <tr key={c.name}><th scope="row">{c.name}</th><td>{c.average_miss_min} min</td><td>{c.rmse_min} min</td><td>{c.variance_explained_pct > 0 ? `${c.variance_explained_pct}%` : 'None'}</td></tr>
            ))}</tbody>
          </table>
        </div>
        {main && forest && (
          <p><b>{mainWins ? 'Gradient boosting has the smaller average miss, so FreightBuddy uses it for arrival times.' : 'The random forest has the smaller average miss here.'}</b> {forest.rmse_min < main.rmse_min && mainWins ? 'The random forest is better at avoiding very big misses, and it explains more of the variance. ' : ''}Most of the variance stays unexplained, because much of a delay is chance that nobody can know in advance.</p>
        )}
      </section>

      <div className="two">
        <section className="panel">
          <h2>Why many trees?</h2>
          <p>One tree is easily misled by odd trips. Taking the mean of many cancels out their separate mistakes.</p>
          <Bars label="Average miss by number of trees" unit=" min" rows={card.by_trees.map((t) => ({ key: t.trees, label: t.trees === 1 ? '1 tree' : `${t.trees} trees`, value: t.average_miss_min }))} />
        </section>
        <section className="panel">
          <h2>What the forest looks at most</h2>
          <p>Measured by mixing up one fact at a time and seeing how much worse the answers get.</p>
          <Bars label="Share of influence" unit="%" rows={card.influence.slice(0, 7).map((f) => ({ key: f.label, label: f.label.replace(/ score, .*/, ''), value: f.pct }))} />
        </section>
      </div>
      <p className="muted small">Built in Python with scikit-learn: RandomForestRegressor for the forest and HistGradientBoostingRegressor for the arrival times. Both learned from the same {card.rows.learn.toLocaleString('en-IN')} moments in older trips.</p>
    </div>
  );
};
