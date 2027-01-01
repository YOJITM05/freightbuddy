import L from 'leaflet';
import { Line, placeAt } from './line';
import type { Tone } from '../lib/format';
import type { WagonKind } from '../ui/TrainArt';

export interface LayerTrain { id: number; line: Line; km: number; kind: WagonKind; tone: Tone; stopped: boolean; dim: boolean }

const WAGONS = 5;
const NS = 'http://www.w3.org/2000/svg';
const make = <K extends keyof SVGElementTagNameMap>(tag: K, cls: string, parent: Element) => {
  const el = document.createElementNS(NS, tag);
  el.setAttribute('class', cls);
  parent.appendChild(el);
  return el;
};

interface Drawn { line: Line; px: L.Point[]; len: number[]; group: SVGGElement; paths: SVGPathElement[] }
interface Running { train: LayerTrain; from: number; to: number; km: number; began: number; lasts: number; seen: number; group: SVGGElement; cars: SVGGElement[] }

/**
 * Draws the track and the trains over a Leaflet map. Each train is an engine and
 * wagons seen from above, and every wagon follows the curve of the track.
 */
export function createRailLayer(map: L.Map, onPick: (id: number) => void, onMove: (id: number, at: L.LatLng) => void) {
  const svg = make('svg', 'rail leaflet-zoom-animated', map.getPanes().overlayPane);
  svg.setAttribute('aria-hidden', 'true');
  const trackLayer = make('g', '', svg), routeLayer = make('g', '', svg), trainLayer = make('g', '', svg);
  const done = make('path', 'rail__done', routeLayer), ahead = make('path', 'rail__ahead', routeLayer);
  let drawn: Drawn[] = [], frame = 0, picked: number | null = null, origin = map.getPixelOrigin();
  const running = new Map<number, Running>();

  const project = (d: Drawn) => {
    d.px = d.line.points.map((p) => map.latLngToLayerPoint([p.lat, p.lng]));
    d.len = [0];
    for (let i = 1; i < d.px.length; i++) d.len.push(d.len[i - 1] + d.px[i].distanceTo(d.px[i - 1]));
    const path = `M${d.px.map((p) => `${p.x} ${p.y}`).join('L')}`;
    d.paths.forEach((el) => el.setAttribute('d', path));
  };

  /** Distance in pixels along the drawn line for a distance in km. */
  const along = (d: Drawn, km: number) => {
    const pts = d.line.points;
    let i = pts.findIndex((p) => p.km >= km);
    if (i < 0) return d.len[d.len.length - 1];
    if (i === 0) return 0;
    return d.len[i - 1] + ((km - pts[i - 1].km) / (pts[i].km - pts[i - 1].km || 1)) * (d.len[i] - d.len[i - 1]);
  };
  const pixel = (d: Drawn, at: number) => {
    let i = d.len.findIndex((l) => l >= at);
    if (i < 0) i = d.len.length - 1;
    i = Math.max(1, i);
    const a = d.px[i - 1], b = d.px[i], t = (at - d.len[i - 1]) / (d.len[i] - d.len[i - 1] || 1);
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, turn: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
  };

  const placeTrain = (r: Running) => {
    const d = drawn.find((x) => x.line === r.train.line);
    if (!d) return;
    const scale = Math.min(2.3, Math.max(0.9, 0.9 + (map.getZoom() - 5) * 0.28));
    const head = along(d, r.km);
    r.cars.forEach((car, i) => {
      const at = head - i * 15.5 * scale;
      if (at < 0) { car.style.display = 'none'; return; }
      const p = pixel(d, at);
      car.style.display = '';
      car.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.turn.toFixed(1)}) scale(${scale.toFixed(2)})`);
    });
    onMove(r.train.id, L.latLng(placeAt(r.train.line, r.km)));
  };

  const drawRoute = () => {
    const r = picked === null ? undefined : running.get(picked);
    const d = r && drawn.find((x) => x.line === r.train.line);
    if (!r || !d) { done.setAttribute('d', ''); ahead.setAttribute('d', ''); return; }
    const cut = d.line.points.findIndex((p) => p.km > r.km), here = pixel(d, along(d, r.km));
    const text = (pts: { x: number; y: number }[]) => `M${pts.map((p) => `${p.x} ${p.y}`).join('L')}`;
    done.setAttribute('d', text([...d.px.slice(0, cut < 0 ? undefined : cut), here]));
    ahead.setAttribute('d', cut < 0 ? '' : text([here, ...d.px.slice(cut)]));
  };

  const tick = (now: number) => {
    frame = 0;
    let busy = false;
    running.forEach((r) => {
      if (r.km === r.to) return;
      const t = Math.min(1, (now - r.began) / r.lasts);
      r.km = t === 1 ? r.to : r.from + (r.to - r.from) * t;
      placeTrain(r);
      if (r.train.id === picked) drawRoute();
      if (t < 1) busy = true;
    });
    if (busy) frame = requestAnimationFrame(tick);
  };

  const redraw = () => {
    origin = map.getPixelOrigin();
    L.DomUtil.setTransform(svg as unknown as HTMLElement, L.point(0, 0), 1);
    const z = map.getZoom();
    svg.style.setProperty('--w', String(Math.min(2, Math.max(0.8, 0.8 + (z - 5) * 0.25))));
    drawn.forEach(project);
    running.forEach(placeTrain);
    drawRoute();
  };
  const moved = () => { if (!map.getPixelOrigin().equals(origin)) redraw(); };
  // While Leaflet animates a zoom, stretch the drawing the same way, then redraw it sharp.
  const zooming = (e: L.ZoomAnimEvent) => {
    const at = (map as any)._latLngToNewLayerPoint(map.layerPointToLatLng([0, 0]), e.zoom, e.center);
    L.DomUtil.setTransform(svg as unknown as HTMLElement, at, map.getZoomScale(e.zoom, map.getZoom()));
  };
  map.on('zoom viewreset move', moved).on('zoomend', redraw).on('zoomanim', zooming as L.ZoomAnimEventHandlerFn);

  return {
    setLines(lines: Line[]) {
      trackLayer.replaceChildren();
      drawn = lines.map((line) => {
        const group = make('g', 'rail__line', trackLayer);
        const paths = ['rail__bed', 'rail__steel', 'rail__ties', 'rail__flow'].map((c) => make('path', c, group));
        paths.slice(0, 2).forEach((p) => p.setAttribute('pathLength', '1'));
        return { line, group, paths, px: [], len: [] };
      });
      redraw();
    },
    setTrains(trains: LayerTrain[], pickedId: number | null) {
      const now = performance.now();
      picked = pickedId;
      running.forEach((r, id) => {
        if (trains.some((t) => t.id === id)) return;
        r.group.remove();
        running.delete(id);
      });
      trains.forEach((train) => {
        let r = running.get(train.id);
        if (!r) {
          const group = make('g', '', trainLayer);
          group.addEventListener('click', () => onPick(train.id));
          // The engine is drawn last, so it stays on top where wagons touch it.
          const cars = Array.from({ length: WAGONS + 1 }, (_, i) => {
            const car = make('g', i ? `car car--${train.kind}` : 'car car--engine', group);
            if (!i) make('path', 'car__beam', car).setAttribute('d', 'M6 -2.5L30 -9V9L6 2.5z');
            const shade = make('rect', 'car__shade', car);
            Object.entries({ x: -7, y: -2.5, width: 14, height: 9, rx: 2 }).forEach(([k, v]) => shade.setAttribute(k, String(v)));
            const box = make('rect', 'car__body', car);
            Object.entries({ x: -7, y: -4.5, width: 14, height: 9, rx: i ? 1.5 : 3.5 }).forEach(([k, v]) => box.setAttribute(k, String(v)));
            const top = make('path', 'car__top', car);
            top.setAttribute('d', i ? { coal: 'M-5 -2.5h10v5h-10z', hopper: 'M-5 -2.5h10v5h-10z', container: 'M0 -4.5v9M-7 0h14', tank: 'M-7 0h14', truck: 'M-4 -2.5h6v5h-6z', covered: 'M-7 0h14' }[train.kind] : 'M2.5 -3h2v6h-2z');
            return car;
          });
          cars.slice().reverse().forEach((c) => group.appendChild(c));
          r = { train, group, cars, from: train.km, to: train.km, km: train.km, began: now, lasts: 1, seen: now };
          running.set(train.id, r);
        }
        r.train = train;
        r.group.setAttribute('class', `mtrain tone-${train.tone}${train.stopped ? ' is-stopped' : ''}${train.dim ? ' is-dim' : ''}${train.id === picked ? ' is-picked' : ''}`);
        if (train.km !== r.to) {
          // Take a little longer than the last gap between updates, so the train never pauses in between.
          // This glides even where other motion is reduced: it is the information, and it can be paused.
          r.lasts = Math.min(4000, Math.max(900, (now - r.seen) * 1.08));
          r.seen = now;
          r.from = train.km < r.km - 60 ? train.km : Math.min(r.km, train.km); // a new trip starts from its own yard
          r.km = r.from;
          r.to = train.km;
          r.began = now;
        }
        placeTrain(r);
      });
      drawRoute();
      if (!frame) frame = requestAnimationFrame(tick);
    },
    where: (id: number) => { const r = running.get(id); return r && L.latLng(placeAt(r.train.line, r.km)); },
    destroy() {
      cancelAnimationFrame(frame);
      map.off('zoom viewreset move', moved).off('zoomend', redraw).off('zoomanim', zooming as L.ZoomAnimEventHandlerFn);
      svg.remove();
    },
  };
}
export type RailLayer = ReturnType<typeof createRailLayer>;
