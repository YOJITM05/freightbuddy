import React, { useState } from 'react';
import { Check, Download, Minus, X } from 'lucide-react';
import { useAnalytics } from '../hooks/useAnalytics';
import { downloadPowerBiExport } from '../api/analytics';
import type { AnalyticsDashboardResponse } from '../types/analytics';
import { Band, Loading, Problem } from '../ui/Band';
import { Bars } from '../ui/Bars';
import { Choices, Count } from '../ui/motion';
import { toast } from '../ui/toast';
import { corridor, duration } from '../lib/format';

type Tab = 'now' | 'india' | 'plan' | 'compare';

const crore = (inr: number) => `₹${(inr / 1e7).toFixed(2)} crore`;
const lakh = (inr: number) => `${inr < 0 ? '−' : ''}₹${(Math.abs(inr) / 1e5).toFixed(2)} lakh`;

const Table: React.FC<{ caption: string; head: string[]; rows: React.ReactNode[][] }> = ({ caption, head, rows }) => (
  <div className="scroll" tabIndex={0} role="region" aria-label={caption}>
    <table>
      <caption className="sr">{caption}</caption>
      <thead><tr>{head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map((cells, i) => <tr key={i}>{cells.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}</tr>)}</tbody>
    </table>
  </div>
);

const Now: React.FC<{ data: AnalyticsDashboardResponse }> = ({ data }) => {
  const { kpi } = data;
  const causes = data.halt_reason_breakdown.filter((h) => h.halt_count > 0);
  return (
    <>
      <dl className="figures">
        <div><dt>Trains</dt><dd><Count value={kpi.total_active_journeys} /></dd></div>
        <div><dt>On time, within {kpi.late_after_minutes} min</dt><dd><Count value={kpi.on_time_performance_pct} suffix="%" /></dd></div>
        <div><dt>Late</dt><dd><Count value={kpi.delayed_count} /></dd></div>
        <div><dt>Stopped or over 2 hours late</dt><dd><Count value={kpi.critical_count} /></dd></div>
        <div><dt>Average delay</dt><dd>{duration(kpi.average_delay_minutes)}</dd></div>
        <div><dt>Stops logged today</dt><dd><Count value={kpi.halts_logged_today} /></dd></div>
      </dl>
      <div className="two">
        <section className="panel">
          <h2>Hours lost, by cause</h2>
          {causes.length ? (
            <Bars label="Hours lost, by cause" unit=" h" rows={causes.map((h) => ({
              key: h.reason_id, label: h.label, value: Math.round(h.total_delay_minutes / 6) / 10,
              detail: `${h.category}, ${h.halt_count} ${h.halt_count === 1 ? 'stop' : 'stops'}`,
            }))} />
          ) : <p className="muted">No stops logged yet.</p>}
        </section>
        <section className="panel">
          <h2>Trains, by cargo</h2>
          <Bars label="Trains, by cargo" unit="" rows={data.commodity_split.map((c) => ({
            key: c.commodity, label: c.commodity, value: c.journey_count, detail: `${c.percentage_of_fleet}% of trains`,
          }))} />
        </section>
      </div>
      <section className="panel">
        <h2>Corridors</h2>
        <Table caption="Corridor performance" head={['Corridor', 'Trains', 'Average delay', 'On time']} rows={data.corridor_performance.map((r) => [
          corridor(r.corridor_name).name, r.journey_count, duration(r.average_delay_minutes), `${r.on_time_performance_pct}%`,
        ])} />
      </section>
    </>
  );
};

const India: React.FC<{ data: AnalyticsDashboardResponse }> = ({ data }) => {
  const years = data.macro_freight_performance ?? [];
  const last = years[years.length - 1];
  return (
    <section className="panel">
      <h2>Indian Railways freight, {years[0]?.fy} to {last?.fy}</h2>
      {last && <p>In {last.fy} the railways carried {last.loading_mt.toLocaleString('en-IN')} million tonnes and earned ₹{last.earnings_cr.toLocaleString('en-IN')} crore, about ₹{Math.round(last.avg_realization_per_tonne).toLocaleString('en-IN')} a tonne.</p>}
      <h3>Million tonnes carried</h3>
      <Bars label="Million tonnes carried, by year" unit="" rows={years.map((y) => ({ key: y.fy, label: y.fy, value: y.loading_mt, detail: `₹${y.earnings_cr.toLocaleString('en-IN')} crore earned` }))} />
      <Table caption="Freight by year" head={['Year', 'Million tonnes', 'Growth', 'Earned (₹ crore)', 'Growth', '₹ per tonne']} rows={years.map((y) => [
        y.fy, y.loading_mt.toLocaleString('en-IN'), y.yoy_loading_pct ? `+${y.yoy_loading_pct}%` : 'First year', y.earnings_cr.toLocaleString('en-IN'),
        y.yoy_earnings_pct ? `+${y.yoy_earnings_pct}%` : 'First year', y.avg_realization_per_tonne.toLocaleString('en-IN'),
      ])} />
      <p className="muted small">Figures from the project report's Indian Railways freight data.</p>
    </section>
  );
};

const Plan: React.FC<{ data: AnalyticsDashboardResponse }> = ({ data }) => {
  const years = data.saas_projections ?? [];
  return (
    <section className="panel">
      <h2>Three-year business plan</h2>
      <p className="note">These are projections, not results. FreightBuddy has no paying customers in this data.</p>
      <h3>Revenue, ₹ crore</h3>
      <Bars label="Projected revenue by year" unit="" rows={years.map((y) => ({ key: y.year, label: y.year.replace('Y', 'Year '), value: Math.round(y.revenue_inr / 1e5) / 100, detail: `${y.end_customers} customers, team of ${y.team_size_fte}` }))} />
      <Table caption="Business plan by year" head={['Year', 'Customers', 'New', 'Revenue', 'Operating profit', 'Yearly run rate', 'Corridors', 'Terminals', 'Team']} rows={years.map((y) => [
        y.year.replace('Y', 'Year '), y.end_customers, `+${y.new_customers}`, crore(y.revenue_inr), lakh(y.ebitda_inr), crore(y.ending_arr_inr), y.corridors_covered, y.terminals_integrated, y.team_size_fte,
      ])} />
    </section>
  );
};

const Cell: React.FC<{ text: string }> = ({ text }) => {
  const kind = /^yes/i.test(text) ? 'good' : /partial/i.test(text) ? 'late' : 'none';
  const Icon = kind === 'good' ? Check : kind === 'late' ? Minus : X;
  return <span className={`mark tone-${kind}`}><Icon aria-hidden="true" />{text}</span>;
};

const Compare: React.FC<{ data: AnalyticsDashboardResponse }> = ({ data }) => (
  <section className="panel">
    <h2>How FreightBuddy compares</h2>
    <p className="muted">Our own scoring out of 6, from the project report. One point for each thing a product does, half for partly.</p>
    <Table caption="Comparison with other products" head={['Product', 'Made for', 'Tracking', 'Stop reason', 'Arrival prediction', 'Alerts', 'Customer login', 'Score']} rows={(data.competitive_benchmarks ?? []).map((b) => [
      b.solution, b.target_user, <Cell text={b.freight_tracking} />, <Cell text={b.halt_reason} />, <Cell text={b.predictive_eta} />, <Cell text={b.proactive_alerts} />, <Cell text={b.self_serve_portal} />, <b>{b.capability_score}</b>,
    ])} />
  </section>
);

export default function AnalyticsPage({ token }: { token: string }) {
  const { data, error, lastUpdated } = useAnalytics(token);
  const [tab, setTab] = useState<Tab>('now');
  const [downloading, setDownloading] = useState(false);

  const exportCsv = async () => {
    setDownloading(true);
    try {
      await downloadPowerBiExport(token);
      toast('File saved. Open it in Power BI or Excel.');
    } catch {
      toast('The file could not be downloaded. Try again.', true);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <Band
        title="Reports"
        lead={`How the sample trains are running.${lastUpdated ? ` Updated ${lastUpdated.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}.` : ''}`}
        action={<button type="button" className="btn btn--amber" onClick={exportCsv} disabled={downloading} aria-busy={downloading}><Download aria-hidden="true" />Download for Power BI</button>}
      />
      <div className="tools">
        <Choices<Tab> label="Which report to show" value={tab} onChange={setTab} options={[
          { key: 'now', label: 'Trains' }, { key: 'india', label: 'India' }, { key: 'plan', label: 'Plan' }, { key: 'compare', label: 'Compare' },
        ]} />
      </div>
      {error && <Problem text={error} />}
      {!data && !error && <Loading text="Loading reports" />}
      {data && <div className="pane" key={tab}>{tab === 'now' ? <Now data={data} /> : tab === 'india' ? <India data={data} /> : tab === 'plan' ? <Plan data={data} /> : <Compare data={data} />}</div>}
    </>
  );
}
