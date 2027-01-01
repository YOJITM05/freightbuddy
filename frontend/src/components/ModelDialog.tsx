import React, { useEffect, useState } from 'react';
import { fetchMLMetrics, MLMetricsResponse } from '../api/simulation';
import { Dialog } from '../ui/Dialog';
import { Loading, Problem } from '../ui/Band';
import { Bars } from '../ui/Bars';

export const ModelDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [metrics, setMetrics] = useState<MLMetricsResponse | null>(null);
  const [failed, setFailed] = useState(false);

  const load = () => {
    setFailed(false);
    fetchMLMetrics().then(setMetrics).catch(() => setFailed(true));
  };
  useEffect(load, []);

  return (
    <Dialog label="How arrival times are predicted" onClose={onClose}>
      <h2>How arrival times are predicted</h2>
      <p className="note">The model learned from {metrics ? metrics.n_training_samples.toLocaleString('en-IN') : 'about 10,000'} computer-made trips. Its scores do not yet tell you how close it gets with real trains.</p>
      {failed ? <Problem text="Model details could not be loaded. Check your connection, then try again." onRetry={load} /> : !metrics ? <Loading text="Loading model details" /> : (
        <>
          <dl className="figures figures--3">
            <div><dt>Typical miss</dt><dd>{metrics.metrics.mae_minutes} min</dd></div>
            <div><dt>Larger misses (RMSE)</dt><dd>{metrics.metrics.rmse_minutes} min</dd></div>
            <div><dt>Fit on test trips (R²)</dt><dd>{metrics.metrics.r2_score}</dd></div>
          </dl>
          <h3>What moves the prediction most</h3>
          <Bars
            label="Share of influence on the prediction"
            unit="%"
            rows={Object.entries(metrics.feature_importances).sort((a, b) => b[1] - a[1]).map(([name, weight]) => ({
              key: name, label: FEATURES[name] ?? name.replace(/_/g, ' '), value: Math.round(weight * 1000) / 10,
            }))}
          />
        </>
      )}
      <div className="dialog__actions"><button type="button" className="btn btn--line" onClick={onClose}>Close</button></div>
    </Dialog>
  );
};

const FEATURES: Record<string, string> = {
  current_speed_kmh: 'Speed now',
  distance_remaining_km: 'Distance left',
  cumulative_halt_delay_min: 'Time lost in stops',
  scheduled_duration_min: 'Planned trip time',
  track_congestion_index: 'Busy track',
  rake_weight_tonnes: 'Train weight',
  loco_hp: 'Engine power',
  weather_impact_factor: 'Weather',
};
