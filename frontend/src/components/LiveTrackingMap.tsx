import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MapContainer, TileLayer, GeoJSON, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { GeoJsonObject } from 'geojson';
import { CloudFog, Maximize2 } from 'lucide-react';
import land from '../map/land.geo.json';
import rivers from '../map/rivers.geo.json';
import india from '../map/india.geo.json';
import { MapMarker } from '../types/tracking';
import { Line, city } from '../map/line';
import { LayerTrain, RailLayer, createRailLayer } from '../map/railLayer';
import { describe } from '../lib/format';
import { Choices, prefersStill } from '../ui/motion';
import { WagonIcon, wagonKind } from '../ui/TrainArt';

export interface MapTrain { marker: MapMarker; line: Line; km: number; dim: boolean }

interface Props {
  trains: MapTrain[];
  lines: Line[];
  selectedId: number | null;
  stationCode: string | null;
  foggy: Set<number>;
  follow: boolean;
  onSelect: (journeyId: number | null) => void;
  onStation: (code: string | null) => void;
  /** The person moved the map by hand. */
  onDrag: () => void;
}

type MapMode = 'simple' | 'detailed' | 'satellite';

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';
const tiles = (mode: MapMode, night: boolean): string[] => {
  if (mode === 'simple') return [];
  const names = mode === 'satellite' ? ['World_Imagery', 'Reference/World_Transportation'] : night ? ['Canvas/World_Dark_Gray_Base', 'Canvas/World_Dark_Gray_Reference'] : ['Canvas/World_Light_Gray_Base', 'Canvas/World_Light_Gray_Reference'];
  return names.map((n) => `${ESRI}/${n}/MapServer/tile/{z}/{y}/{x}`);
};

const ON_ROUTE = new Set(['Maharashtra', 'Gujarat', 'Rajasthan', 'Haryana', 'Uttar Pradesh', 'Delhi']);
const PLACES: [string, number, number, boolean?][] = [
  ['Maharashtra', 19.5, 76], ['Gujarat', 22.5, 70.9], ['Rajasthan', 27, 72.4], ['Haryana', 29.6, 75.9], ['Uttar Pradesh', 28, 81],
  ['Madhya Pradesh', 24.5, 79.1], ['Punjab', 30.9, 75.4], ['Bihar', 26.3, 85.9], ['Arabian Sea', 18.6, 69.6, true],
];

/** Cities near the line that help people find their way. The trains do not stop there. Those marked true are close to the line, so they show only when zoomed in. */
const CITIES: [string, number, number, boolean?][] = [
  ['Jaipur', 26.92, 75.79], ['Jodhpur', 26.24, 73.02], ['Lucknow', 26.85, 80.95, true], ['Bhopal', 23.26, 77.41], ['Agra', 27.18, 78.01, true], ['Nagpur', 21.15, 79.09], ['Prayagraj', 25.44, 81.85, true], ['Delhi', 28.66, 77.1, true], ['Pune', 18.52, 73.86], ['Patna', 25.6, 85.14],
];

const textIcon = (cls: string, text: string) => {
  const el = document.createElement('span');
  el.textContent = text;
  return L.divIcon({ className: cls, iconSize: [0, 0], html: el });
};

const Land = React.memo(() => (
  <>
    <GeoJSON data={land as unknown as GeoJsonObject} interactive={false} style={{ className: 'land land--near', weight: 1 }} attribution='Natural Earth' />
    <GeoJSON data={india as unknown as GeoJsonObject} interactive={false} style={(f) => ({ className: `land${ON_ROUTE.has(f?.properties?.n) ? ' land--route' : ''}`, weight: 1 })} attribution='<a href="https://github.com/datameet/maps">DataMeet</a> (CC BY 4.0)' />
    <GeoJSON data={rivers as unknown as GeoJsonObject} interactive={false} style={(f) => ({ className: `river${f?.properties?.big ? ' river--big' : ''}` })} />
    {CITIES.map(([name, lat, lng, close]) => <Marker key={name} position={[lat, lng]} icon={textIcon(`town${close ? ' town--close' : ''}`, name)} interactive={false} keyboard={false} zIndexOffset={-1900} />)}
    {PLACES.map(([name, lat, lng, sea]) => <Marker key={name} position={[lat, lng]} icon={textIcon(`place${sea ? ' place--sea' : ''}`, name)} interactive={false} keyboard={false} zIndexOffset={-2000} />)}
  </>
));

// Leaflet markers take focus but ignore Enter, so the map says what it does.
const onEnter = (act: () => void) => (e: L.LeafletKeyboardEvent) => {
  if (e.originalEvent.key !== 'Enter' && e.originalEvent.key !== ' ') return;
  e.originalEvent.preventDefault();
  act();
};

const Station: React.FC<{ stop: Line['stations'][number]; on: boolean; busy: boolean; onPick: (code: string) => void }> = React.memo(({ stop, on, busy, onPick }) => {
  const icon = useMemo(() => {
    const el = document.createElement('span');
    el.innerHTML = '<i></i>';
    el.append(city(stop));
    return L.divIcon({ className: `mstop mstop--${stop.code}${on ? ' is-on' : ''}${busy ? ' is-busy' : ''}`, iconSize: [30, 30], iconAnchor: [15, 15], html: el });
  }, [stop.code, on, busy]);
  const events = useMemo(() => ({ click: () => onPick(stop.code), keydown: onEnter(() => onPick(stop.code)) }), [stop.code, onPick]);
  return <Marker position={[stop.latitude, stop.longitude]} icon={icon} eventHandlers={events} title={stop.name} alt={`${city(stop)} station`} />;
});

const Pin: React.FC<{ train: MapTrain; on: boolean; fog: boolean }> = ({ train: { marker, dim }, on, fog }) => {
  const d = describe(marker.status, marker.delay_minutes);
  return (
    <div className={`pin tone-${d.tone}${d.stopped ? ' is-stopped' : ''}${on ? ' is-on' : ''}${dim ? ' is-dim' : ''}`}>
      {fog && <CloudFog className="pin__fog" aria-hidden="true" />}
      <span className="pin__face"><WagonIcon kind={wagonKind(marker.rake_number)} /></span>
      <span className="pin__text"><b>{marker.commodity}</b>{d.label}</span>
    </div>
  );
};

/** Track and trains, drawn by the rail layer, with a pin above each engine. */
const Rails: React.FC<Props> = ({ trains, lines, selectedId, stationCode, foggy, follow, onSelect, onStation, onDrag }) => {
  const map = useMap();
  const layer = useRef<RailLayer>();
  const pins = useRef(new Map<number, { marker: L.Marker; el: HTMLElement }>());
  const live = useRef({ onSelect, onDrag, selectedId, follow });
  live.current = { onSelect, onDrag, selectedId, follow };
  const flying = useRef(false);
  const fitted = useRef(false);
  const [, show] = useState(0);

  const whole = (animate: boolean) => {
    const pts = lines.flatMap((l) => l.points.map((p) => [p.lat, p.lng] as [number, number]));
    if (pts.length) map.fitBounds(pts, { paddingTopLeft: [92, 96], paddingBottomRight: [88, 56], animate });
  };

  useEffect(() => {
    const rail = createRailLayer(map, (id) => live.current.onSelect(id), (id, at) => {
      pins.current.get(id)?.marker.setLatLng(at);
      if (live.current.follow && id === live.current.selectedId && !flying.current) map.panTo(at, { animate: false });
    });
    layer.current = rail;
    map.attributionControl.setPrefix(false);
    const size = () => {
      const box = map.getContainer().classList, zoom = map.getZoom();
      box.toggle('is-near', zoom >= 7);
      box.toggle('is-far', zoom < 5);
    };
    const dragged = () => live.current.onDrag();
    const settled = () => { flying.current = false; };
    map.on('zoomend', size).on('dragstart', dragged).on('moveend', settled);
    size();
    const resized = new ResizeObserver(() => map.invalidateSize());
    resized.observe(map.getContainer());
    return () => {
      map.off('zoomend', size).off('dragstart', dragged).off('moveend', settled);
      resized.disconnect();
      rail.destroy();
      pins.current.forEach((p) => p.marker.remove());
      pins.current.clear();
    };
  }, [map]);

  useEffect(() => {
    layer.current?.setLines(lines);
    if (!fitted.current && lines.length) { fitted.current = true; whole(false); }
  }, [lines]);

  useEffect(() => {
    let changed = false;
    pins.current.forEach((p, id) => {
      if (trains.some((t) => t.marker.journey_id === id)) return;
      p.marker.remove();
      pins.current.delete(id);
      changed = true;
    });
    trains.forEach(({ marker }) => {
      if (pins.current.has(marker.journey_id)) return;
      const el = document.createElement('div');
      const pin = L.marker([marker.latitude, marker.longitude], {
        icon: L.divIcon({ className: 'pin-wrap', iconSize: [44, 44], iconAnchor: [22, 52], html: el }), riseOnHover: true, zIndexOffset: 500,
      }).on('click', () => live.current.onSelect(marker.journey_id)).on('keydown', onEnter(() => live.current.onSelect(marker.journey_id))).addTo(map);
      pins.current.set(marker.journey_id, { marker: pin, el });
      changed = true;
    });
    trains.forEach(({ marker }) => {
      const d = describe(marker.status, marker.delay_minutes), pin = pins.current.get(marker.journey_id)!.marker;
      pin.setZIndexOffset(marker.journey_id === selectedId ? 3000 : d.tone === 'bad' ? 900 : 500);
      pin.getElement()?.setAttribute('aria-label', `${marker.commodity} train ${marker.rake_number}, ${d.label}`);
    });
    layer.current?.setTrains(trains.map(({ marker, line, km, dim }): LayerTrain => {
      const d = describe(marker.status, marker.delay_minutes);
      return { id: marker.journey_id, line, km, dim, kind: wagonKind(marker.rake_number), tone: d.tone, stopped: d.stopped };
    }), selectedId);
    if (changed) show((n) => n + 1);
  }, [trains, selectedId, map]);

  // Fly only when another train or station is chosen. Following every update would fight the person's own dragging.
  const station = lines.flatMap((l) => l.stations).find((s) => s.code === stationCode);
  const first = useRef(true);
  useEffect(() => {
    const at = selectedId !== null ? layer.current?.where(selectedId) : station && L.latLng(station.latitude, station.longitude);
    if (!at) {
      if (!first.current && !live.current.follow) whole(!prefersStill());
      first.current = false;
      return;
    }
    first.current = false;
    const zoom = Math.max(map.getZoom(), 7);
    if (prefersStill()) map.setView(at, zoom, { animate: false });
    else { flying.current = true; map.flyTo(at, zoom, { duration: 1.2 }); }
  }, [selectedId, stationCode, trains.length > 0]);

  return (
    <>
      {[...new Map(lines.flatMap((l) => l.stations).map((s) => [s.code, s])).values()].map((s) => <Station key={s.code} stop={s} on={s.code === stationCode} busy={trains.some((t) => t.line.stations.some((x) => x.code === s.code && Math.abs(x.cumulative_km - t.km) < 14))} onPick={onStation} />)}
      {trains.map((t) => {
        const pin = pins.current.get(t.marker.journey_id);
        return pin && createPortal(<Pin train={t} on={t.marker.journey_id === selectedId} fog={foggy.has(t.marker.journey_id)} />, pin.el, String(t.marker.journey_id));
      })}
      {createPortal(<button type="button" className="map__whole" onClick={() => { onSelect(null); onStation(null); whole(!prefersStill()); }}><Maximize2 aria-hidden="true" />Whole map</button>, map.getContainer())}
    </>
  );
};

export const LiveTrackingMap: React.FC<Props> = (props) => {
  const [mode, setMode] = useState<MapMode>('simple');
  const [night, setNight] = useState(document.documentElement.dataset.theme === 'night');

  useEffect(() => {
    const watch = new MutationObserver(() => setNight(document.documentElement.dataset.theme === 'night'));
    watch.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    return () => watch.disconnect();
  }, []);

  return (
    <div className={`map map--${mode}`}>
      <div className="map__tools">
        <Choices<MapMode> label="Map style" value={mode} onChange={setMode} options={[{ key: 'simple', label: 'Simple' }, { key: 'detailed', label: 'Detailed' }, { key: 'satellite', label: 'Satellite' }]} />
      </div>
      <MapContainer center={[23.8, 77.5]} zoom={5} zoomSnap={0.25} zoomDelta={1} minZoom={4} maxZoom={14} maxBounds={[[3, 58], [40, 102]]} scrollWheelZoom className="map__canvas">
        {mode === 'simple' && <Land />}
        {tiles(mode, night).map((url, i) => (
          <TileLayer key={url} url={url} noWrap maxNativeZoom={mode === 'satellite' ? 18 : 16} attribution={i ? undefined : 'Map &copy; <a href="https://www.esri.com/">Esri</a>'} />
        ))}
        <Rails {...props} />
      </MapContainer>
    </div>
  );
};
