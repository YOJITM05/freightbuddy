import axios from 'axios';
import type { EtaReason } from '../types/tracking';

export interface ArrivalTrain {
  journey_id: number;
  rake_number: string;
  commodity: string;
  destination: string;
  km_left: number;
  status: string;
  speed_kmph: number;
  bad_weather: number;
  scheduled_arrival: string;
  predicted_eta: string;
  delay_minutes: number;
  eta_low?: string | null;
  eta_high?: string | null;
  late_chance?: number | null;
  eta_reasons?: EtaReason[] | null;
}

export interface CloseArrival {
  place: string;
  trains: string[];
  journey_ids: number[];
  first_eta: string;
  second_eta: string;
  chance: number;
  within_hours: number;
}

export interface Arrivals {
  trains: ArrivalTrain[];
  close_arrivals: CloseArrival[];
  late_after_minutes: number;
  model_ready: boolean;
}

export interface Conditions { stop_minutes: number; speed_kmh: number; bad_weather: number }

export interface WhatIf {
  scheduled_arrival: string;
  predicted_eta: string;
  eta_low: string;
  eta_high: string;
  late_chance: number;
}

interface Scores { typical_miss_min: number; average_miss_min: number; inside_window_pct: number; average_window_min: number }

export interface ModelCard {
  data: string;
  simulated: boolean;
  rows: { learn: number; adjust: number; test: number };
  test: Scores;
  simple_guesses: Record<string, number>;
  better_than_best_guess_pct: number;
  by_distance: (Scores & { from_km: number; to_km: number })[];
  influence: Record<string, number>;
  harder_railway?: Scores;
}

const auth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('fb_token') || localStorage.getItem('token') || ''}` } });

export const fetchArrivals = () => axios.get<Arrivals>('/api/arrivals', auth()).then((r) => r.data);
export const fetchModelCard = () => axios.get<ModelCard>('/api/arrivals/model', auth()).then((r) => r.data);
export const askWhatIf = (journey_id: number, conditions: Conditions) =>
  axios.post<WhatIf>('/api/arrivals/what-if', { journey_id, ...conditions }, auth()).then((r) => r.data);

export interface Spread {
  count: number;
  mean: number;
  median: number;
  mode_from: number;
  mode_to: number;
  variance: number;
  std: number;
  within_one_std_pct: number;
  bins: { from: number; to: number; count: number }[];
}

export interface LearningCard {
  data: string;
  simulated: boolean;
  trees: number;
  rows: { learn: number; test: number };
  delays: Spread;
  compared: { name: string; average_miss_min: number; rmse_min: number; variance_explained_pct: number }[];
  by_trees: { trees: number; average_miss_min: number }[];
  influence: { label: string; pct: number }[];
}

export interface ForestVote {
  votes: number[];
  summary: Spread;
  late_now_min: number;
  main_model_min: number | null;
  questions: { label: string; unit: string; limit: number; value: number; yes: boolean }[];
}

export const fetchLearning = () => axios.get<LearningCard>('/api/arrivals/learning', auth()).then((r) => r.data);
export const fetchForest = (journey_id: number) => axios.get<ForestVote>(`/api/arrivals/${journey_id}/forest`, auth()).then((r) => r.data);
