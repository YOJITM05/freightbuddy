import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapMarker, RoutePath } from '../types/tracking';
import { describe } from '../lib/format';
import { Choices, prefersStill } from '../ui/motion';

interface Props {
  markers: MapMarker[];
  routes: RoutePath[];
  selectedId: number | null;
  onSelect: (journeyId: number) => void;
}

type MapMode = 'plain' | 'dark' | 'satellite';

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';
const TILES: Record<MapMode, string[]> = {
  plain: [`${ESRI}/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`, `${ESRI}/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}`],
  dark: [`${ESRI}/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`, `${ESRI}/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}`],
  satellite: [`${ESRI}/World_Imagery/MapServer/tile/{z}/{y}/{x}`, `${ESRI}/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}`],
};

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const trainIcon = (m: MapMarker, selected: boolean) => {
  const d = describe(m.status, m.delay_minutes);
  return L.divIcon({
    className: `mtrain-wrap${d.stopped ? '' : ' mtrain-glide'}`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    html: `<div class="mtrain tone-${d.tone}${d.stopped ? ' is-stopped' : ''}${selected ? ' is-picked' : ''}">
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="currentColor"/><path d="M5.5 5.5h9v4h-9z" fill="var(--eye)"/><circle cx="6.5" cy="13" r="1.2" fill="var(--eye)"/><circle cx="13.5" cy="13" r="1.2" fill="var(--eye)"/></svg>
      <b>${escapeHtml(m.rake_number)}</b></div>`,
  });
};

const stationIcon = (code: string) =>
  L.divIcon({ className: 'mstop-wrap', iconSize: [12, 12], iconAnchor: [6, 6], html: `<i class="mstop"></i><span class="mstop__code">${escapeHtml(code)}</span>` });

/** Fits the lines once, moves to a train when it is chosen, and stops markers sliding during a zoom. */
const Camera: React.FC<{ routes: RoutePath[]; target: MapMarker | undefined }> = ({ routes, target }) => {
  const map = useMap();
  const fitted = React.useRef(false);

  useEffect(() => {
    const box = map.getContainer();
    let timer = 0;
    const hold = () => { clearTimeout(timer); box.classList.add('no-glide'); };
    const release = () => { timer = window.setTimeout(() => box.classList.remove('no-glide'), 120); };
    map.on('zoomstart', hold).on('zoomend', release);
    const resized = new ResizeObserver(() => map.invalidateSize());
    resized.observe(box);
    return () => { clearTimeout(timer); map.off('zoomstart', hold).off('zoomend', release); resized.disconnect(); };
  }, [map]);

  useEffect(() => {
    const points = routes.flatMap((r) => r.stations.map((s) => [s.latitude, s.longitude] as [number, number]));
    if (fitted.current || !points.length) return;
    fitted.current = true;
    map.fitBounds(points, { paddingTopLeft: [40, 84], paddingBottomRight: [40, 30] });
  }, [map, routes]);

  const id = target?.journey_id;
  useEffect(() => {
    if (!target) return;
    const zoom = Math.max(map.getZoom(), 7);
    if (prefersStill()) map.setView([target.latitude, target.longitude], zoom);
    else map.flyTo([target.latitude, target.longitude], zoom, { duration: 1.1 });
    // Only when another train is chosen. Following every update would fight the person's own dragging.
  }, [id, map]);

  return null;
};

export const LiveTrackingMap: React.FC<Props> = ({ markers, routes, selectedId, onSelect }) => {
  const [mode, setMode] = useState<MapMode>(document.documentElement.dataset.theme === 'night' ? 'dark' : 'plain');
  const [tracks, setTracks] = useState(false);

  return (
    <div className={`map map--${mode}`}>
      <div className="map__tools">
        <Choices<MapMode> label="Map style" value={mode} onChange={setMode} options={[{ key: 'plain', label: 'Light' }, { key: 'dark', label: 'Dark' }, { key: 'satellite', label: 'Satellite' }]} />
        <label className="check"><input type="checkbox" checked={tracks} onChange={(e) => setTracks(e.target.checked)} /> All tracks</label>
      </div>
      <MapContainer center={[23.8, 77.5]} zoom={5} minZoom={4} maxBounds={[[5, 60], [38, 98]]} scrollWheelZoom zoomControl className="map__canvas">
        <Camera routes={routes} target={markers.find((m) => m.journey_id === selectedId)} />
        {TILES[mode].map((url, i) => (
          <TileLayer key={url} url={url} noWrap maxNativeZoom={mode === 'satellite' ? 18 : 16} attribution={i ? undefined : 'Map &copy; <a href="https://www.esri.com/">Esri</a>'} />
        ))}
        {tracks && (
          <TileLayer url="https://{s}.tile.openrailwaymap.org/standard/{z}/{x}/{y}.png" noWrap opacity={0.7} maxZoom={19} attribution='Tracks &copy; <a href="https://www.openrailwaymap.org">OpenRailwayMap</a>' />
        )}
        {routes.map((route) => {
          const line = route.stations.map((s) => [s.latitude, s.longitude] as [number, number]);
          return (
            <React.Fragment key={route.id}>
              <Polyline positions={line} pathOptions={{ className: 'mline mline--bed', weight: 9 }} />
              <Polyline positions={line} pathOptions={{ className: 'mline mline--rail', weight: 4 }} />
              {route.stations.map((s) => (
                <Marker key={s.code} position={[s.latitude, s.longitude]} icon={stationIcon(s.code)} keyboard={false}>
                  <Tooltip direction="top" offset={[0, -8]}>{s.name}, {s.cumulative_km.toLocaleString('en-IN')} km</Tooltip>
                </Marker>
              ))}
            </React.Fragment>
          );
        })}
        {markers.map((m) => <TrainMarker key={m.journey_id} marker={m} selected={m.journey_id === selectedId} onSelect={onSelect} />)}
      </MapContainer>
    </div>
  );
};

// The icon is rebuilt only when it looks different, so a new position reuses the
// same element and the CSS transition glides it there.
const TrainMarker: React.FC<{ marker: MapMarker; selected: boolean; onSelect: (id: number) => void }> = ({ marker, selected, onSelect }) => {
  const d = describe(marker.status, marker.delay_minutes);
  const icon = useMemo(() => trainIcon(marker, selected), [marker.rake_number, d.tone, d.stopped, selected]);
  const events = useMemo(() => ({ click: () => onSelect(marker.journey_id) }), [marker.journey_id, onSelect]);
  return <Marker position={[marker.latitude, marker.longitude]} icon={icon} eventHandlers={events} zIndexOffset={selected ? 1000 : 500} title={`${marker.rake_number}, ${d.label}`} alt={`${marker.rake_number}, ${d.label}`} />;
};
