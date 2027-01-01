import type { RoutePath, StationPoint } from '../types/tracking';

type Point = [lat: number, lng: number];
export interface LinePoint { lat: number; lng: number; km: number }
export interface Line { id: number; name: string; stations: StationPoint[]; points: LinePoint[]; total: number }

/** Places the real track passes between the stations we know, so the line bends where it should. Approximate. */
const BENDS: Record<string, Point[]> = {
  'JNPT>BSR': [[19.18, 73]],
  'BSR>ST': [[20.37, 72.92]],
  'ADI>PNU': [[23.6, 72.38]],
  'PNU>RE': [[24.48, 72.78], [25.73, 73.61], [26.45, 74.64], [26.87, 75.24], [27.4, 75.6]],
  'RE>DER': [[28.25, 77.05]],
  'DDU>CNB': [[25.38, 81.87]],
  'CNB>DER': [[26.78, 79.02], [27.21, 78.24], [28.25, 77.85]],
};

const CITY: Record<string, string> = {
  JNPT: 'Mumbai port', BSR: 'Vasai', ST: 'Surat', BRC: 'Vadodara', ADI: 'Ahmedabad', PNU: 'Palanpur',
  RE: 'Rewari', DER: 'Dadri', CNB: 'Kanpur', DDU: 'Mughalsarai',
};
export const city = (s: { code: string; name: string }) => CITY[s.code] ?? s.name;

const STEPS = 8;

/** A smooth curve through every station and bend, with the distance from the start at each point. */
export function buildLine(route: RoutePath): Line {
  const knots: { at: Point; km?: number }[] = [];
  route.stations.forEach((s, i) => {
    knots.push({ at: [s.latitude, s.longitude], km: s.cumulative_km });
    const next = route.stations[i + 1];
    if (next) BENDS[`${s.code}>${next.code}`]?.forEach((at) => knots.push({ at }));
  });

  const points: LinePoint[] = [];
  const marks: { index: number; km: number }[] = [];
  knots.forEach((k, i) => {
    if (k.km !== undefined) marks.push({ index: points.length, km: k.km });
    points.push({ lat: k.at[0], lng: k.at[1], km: 0 });
    const p0 = (knots[i - 1] ?? k).at, p1 = k.at, p2 = knots[i + 1]?.at, p3 = (knots[i + 2] ?? knots[i + 1])?.at;
    if (!p2 || !p3) return;
    for (let n = 1; n < STEPS; n++) {
      const t = n / STEPS;
      // Cubic Hermite with short tangents, so close bends do not overshoot.
      const mix = (a: number, b: number, c: number, d: number) => {
        const out = (c - a) * 0.35, into = (d - b) * 0.35, t2 = t * t, t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * out + (3 * t2 - 2 * t3) * c + (t3 - t2) * into;
      };
      points.push({ lat: mix(p0[0], p1[0], p2[0], p3[0]), lng: mix(p0[1], p1[1], p2[1], p3[1]), km: 0 });
    }
  });

  // Station distances are known. In between, share them out by length along the curve.
  const gap = (a: LinePoint, b: LinePoint) => Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180));
  marks.forEach((m, i) => {
    points[m.index].km = m.km;
    const end = marks[i + 1];
    if (!end) return;
    let all = 0;
    for (let j = m.index; j < end.index; j++) all += gap(points[j], points[j + 1]);
    let run = 0;
    for (let j = m.index + 1; j < end.index; j++) {
      run += gap(points[j - 1], points[j]);
      points[j].km = m.km + ((end.km - m.km) * run) / (all || 1);
    }
  });
  return { id: route.id, name: route.corridor_name, stations: route.stations, points, total: points[points.length - 1]?.km || 1 };
}

/** The place on the line at a distance from its start. */
export function placeAt(line: Line, km: number): Point {
  const { points } = line;
  let i = points.findIndex((p) => p.km >= km);
  if (i < 0) i = points.length - 1;
  if (i === 0) return [points[0].lat, points[0].lng];
  const a = points[i - 1], b = points[i], t = (km - a.km) / (b.km - a.km || 1);
  return [a.lat + (b.lat - a.lat) * t, a.lng + (b.lng - a.lng) * t];
}

/** Stations behind and ahead of a train, with the distance to each. */
export function stops(line: Line, km: number) {
  const list = line.stations.map((s) => ({ ...s, away: Math.round(s.cumulative_km - km) }));
  return { list, next: list.find((s) => s.away > 0) };
}
