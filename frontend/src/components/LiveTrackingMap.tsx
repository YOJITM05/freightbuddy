import React, { useMemo, useState } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { MapMarker, RoutePath } from '../types/tracking';
import { Train, MapPin, Clock, AlertTriangle, Layers, Navigation, Radio, Compass } from 'lucide-react';

interface Props {
  markers: MapMarker[];
  routes: RoutePath[];
}

type MapMode = 'satellite' | 'dark' | 'topo';

// Helper component to smoothly pan/zoom map when user selects a rake from HUD dropdown
const MapFlyTo: React.FC<{ targetCoords: [number, number] | null }> = ({ targetCoords }) => {
  const map = useMap();
  React.useEffect(() => {
    if (targetCoords) {
      map.flyTo(targetCoords, 9, { duration: 1.5 });
    }
  }, [targetCoords, map]);
  return null;
};

// Create custom HTML train marker icon using Leaflet L.divIcon
const createCustomTrainIcon = (marker: MapMarker, isMoving: boolean) => {
  const isCritical = marker.status === 'Critical';
  const isDelayed = marker.status === 'Delayed';

  const pulseClass = isCritical ? 'train-pulse-rose' : isDelayed ? 'train-pulse-amber' : 'train-pulse-emerald';
  const borderColor = isCritical ? '#f43f5e' : isDelayed ? '#f59e0b' : '#10b981';
  const moveClass = isMoving ? 'animate-pulse-slow' : '';

  const html = `
    <div class="relative flex flex-col items-center justify-center cursor-pointer w-full h-full">
      <!-- Floating Rake Label Tag -->
      <div style="background: rgba(12, 18, 34, 0.95); border: 1px solid ${borderColor};" class="px-2 py-0.5 rounded-lg shadow-xl mb-1 flex items-center gap-1.5 whitespace-nowrap backdrop-blur-md">
        <span class="w-1.5 h-1.5 rounded-full ${isCritical ? 'bg-rose-400' : isDelayed ? 'bg-amber-400' : 'bg-emerald-400'} animate-pulse"></span>
        <span class="font-mono text-[10px] font-bold text-white tracking-wider">#${marker.rake_number}</span>
      </div>

      <!-- Radar Pulse Ring & Train Icon Badge -->
      <div class="relative flex items-center justify-center">
        <div class="absolute w-8 h-8 rounded-full ${pulseClass} ${moveClass}"></div>
        <div style="background: ${marker.color_code}; border: 2px solid #ffffff; box-shadow: 0 0 16px ${marker.color_code};" class="w-7 h-7 rounded-full flex items-center justify-center text-slate-950 relative z-10 transition-transform duration-300 hover:scale-125">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/>
            <line x1="4" x2="4" y1="22" y2="15"/>
          </svg>
        </div>
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-leaflet-icon ' + (isMoving ? 'train-moving-icon' : ''),
    iconSize: [80, 50],
    iconAnchor: [40, 35],
  });
};

// Create custom HTML station pin icon using Leaflet L.divIcon
const createCustomStationIcon = (code: string) => {
  const html = `
    <div class="flex flex-col items-center justify-center cursor-pointer w-full h-full">
      <div class="px-1.5 py-0.5 bg-obsidian-950/90 border border-sky-500/40 rounded text-[9px] font-mono font-extrabold text-sky-300 shadow-md mb-0.5 backdrop-blur-md">
        ${code}
      </div>
      <div class="w-3 h-3 rounded-full bg-sky-500 border-2 border-white shadow-glow-sky"></div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-leaflet-icon',
    iconSize: [40, 30],
    iconAnchor: [20, 20],
  });
};

const formatEtaDelta = (isoEta?: string | null): string | null => {
  if (!isoEta) return null;
  const ms = new Date(isoEta).getTime();
  if (Number.isNaN(ms)) return null;
  return `${Math.round(Math.abs((Date.now() - ms) / 60000))}m`;
};

export const LiveTrackingMap: React.FC<Props> = ({ markers, routes }) => {
  const [mapMode, setMapMode] = useState<MapMode>('satellite');
  const [selectedRakeId, setSelectedRakeId] = useState<number | null>(null);

  const center: [number, number] = [22.5, 76.0]; // Centered over Indian Railways freight corridor
  const lastUpdate = new Date();

  // Compute fly-to coords for selected rake
  const selectedMarker = markers.find((m) => m.journey_id === selectedRakeId);
  const flyToCoords: [number, number] | null = selectedMarker
    ? [selectedMarker.latitude, selectedMarker.longitude]
    : null;

  return (
    <div className="relative w-full h-[700px] rounded-3xl overflow-hidden shadow-glass-panel border border-slate-800/80 group">
      {/* Floating Map HUD Overlay Controls */}
      <div className="absolute top-4 left-4 z-[1000] flex flex-wrap items-center gap-3 pointer-events-auto">
        {/* Layer Switcher Pill */}
        <div className="glass-panel p-1.5 rounded-2xl border border-slate-700/80 shadow-2xl flex items-center gap-1">
          <button
            onClick={() => setMapMode('satellite')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              mapMode === 'satellite'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 shadow-glow-emerald'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Satellite Aerial</span>
          </button>

          <button
            onClick={() => setMapMode('dark')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              mapMode === 'dark'
                ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-glow-sky'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Dark Tactical</span>
          </button>

          <button
            onClick={() => setMapMode('topo')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              mapMode === 'topo'
                ? 'bg-gradient-to-r from-purple-500 to-indigo-600 text-white shadow-glow-purple'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Railway Topo</span>
          </button>
        </div>
      </div>

      {/* Top Right Live Telemetry Quick Target Jump Selector */}
      <div className="absolute top-4 right-4 z-[1000] glass-panel px-4 py-2 rounded-2xl border border-slate-700/80 shadow-2xl flex items-center gap-3 pointer-events-auto">
        <Navigation className="w-4 h-4 text-emerald-400 animate-pulse" />
        <span className="text-xs font-mono font-bold text-slate-300">Live Telemetry</span>
        <select
          value={selectedRakeId ?? ''}
          onChange={(e) => setSelectedRakeId(e.target.value ? Number(e.target.value) : null)}
          className="bg-obsidian-900 border border-slate-700 rounded-xl px-3 py-1 text-xs font-mono font-bold text-emerald-400 outline-none focus:border-emerald-500 transition-colors"
        >
          <option value="">Select Rake on Radar…</option>
          {markers.map((m) => {
            const etaDelta = formatEtaDelta(m.predicted_eta);
            return (
              <option key={m.journey_id} value={m.journey_id}>
                #{m.rake_number} ({m.current_station_name}) · {m.status}
                {etaDelta ? ` · △${etaDelta}` : ''}
              </option>
            );
          })}
        </select>
      </div>

      {/* Connection Status Badge */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-glow-emerald">
        {markers.length} rakes live • {lastUpdate.toLocaleTimeString()}
      </div>

      <MapContainer
        center={center}
        zoom={6}
        minZoom={4}
        maxBounds={[[5.0, 60.0], [38.0, 98.0]]}
        scrollWheelZoom={true}
        className="w-full h-full z-0"
      >
        <MapFlyTo targetCoords={flyToCoords} />

        {/* Map Tile Layers */}
        {mapMode === 'satellite' && (
          <>
            {/* Esri World Imagery (Real Satellite Base) */}
            <TileLayer
              noWrap={true}
              attribution='&copy; <a href="https://www.esri.com/">Esri World Imagery</a> &mdash; GIS Satellite Corridor'
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            />
            {/* Esri World Transportation & Labels Overlay */}
            <TileLayer
              noWrap={true}
              url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}"
            />
          </>
        )}

        {mapMode === 'dark' && (
          <TileLayer
            noWrap={true}
            attribution='&copy; <a href="https://www.esri.com/">Esri Canvas</a> &mdash; Dark Tactical Radar'
            url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
          />
        )}

        {mapMode === 'topo' && (
          <TileLayer
            noWrap={true}
            attribution='&copy; <a href="https://carto.com/">CARTO Voyager</a> &mdash; Railway Topography'
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          />
        )}

        {/* OpenRailwayMap Real-World Track Infrastructure Overlay */}
        <TileLayer
          noWrap={true}
          opacity={0.85}
          attribution='&copy; <a href="https://www.openrailwaymap.org">OpenRailwayMap</a>'
          url="https://{s}.tile.openrailwaymap.org/standard/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        {/* Realistic Dual-Layer Railway Corridors */}
        {routes.map((route) => {
          const coordinates: [number, number][] = route.stations.map((st) => [st.latitude, st.longitude]);
          return (
            <React.Fragment key={route.id}>
              {/* Dark Track Bed Underlay */}
              <Polyline
                positions={coordinates}
                pathOptions={{ color: '#090D16', weight: 8, opacity: 0.85 }}
              />
              {/* Glowing Dashed Railway Track Polyline */}
              <Polyline
                positions={coordinates}
                pathOptions={{ color: '#0ea5e9', weight: 3.5, opacity: 0.95, dashArray: '8, 8' }}
              />
              {/* Station Node Markers */}
              {route.stations.map((st) => (
                <Marker
                  key={st.code}
                  position={[st.latitude, st.longitude]}
                  icon={createCustomStationIcon(st.code)}
                >
                  <Popup>
                    <div className="p-2 space-y-1 font-sans">
                      <div className="flex items-center gap-1.5 text-sky-400 font-bold text-xs font-display">
                        <MapPin className="w-3.5 h-3.5" />
                        Station: {st.name} ({st.code})
                      </div>
                      <p className="text-[11px] text-slate-300 font-mono">Cumulative Corridor: {st.cumulative_km} km</p>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </React.Fragment>
          );
        })}

        {/* Dynamic HTML Train Locomotive Markers */}
        {markers.map((marker) => (
          <TrainMarker
            key={marker.journey_id}
            marker={marker}
            onSelect={() => setSelectedRakeId(marker.journey_id)}
          />
        ))}
      </MapContainer>
    </div>
  );
};

// One rake on the map. The Leaflet icon is memoised on visual state only (status /
// rake / moving flag) so a position-only update reuses the same DOM node and the
// CSS `transition: transform` in index.css glides the dot to its new spot.
const TrainMarker: React.FC<{ marker: MapMarker; onSelect: () => void }> = ({ marker, onSelect }) => {
  const eta = new Date(marker.predicted_eta);
  const hasEta = !Number.isNaN(eta.getTime());

  // A rake glides between position updates unless it is actually stopped at a halt.
  // (A "Critical" rake is severely delayed but still rolling, so it still animates.)
  const isMoving = marker.progress_pct > 0 && marker.status.toLowerCase() !== 'halted';
  const timeUntilEta = hasEta ? Math.round(Math.abs((Date.now() - eta.getTime()) / 60000)) : null;

  const icon = useMemo(
    () => createCustomTrainIcon(marker, isMoving),
    [marker.rake_number, marker.status, marker.color_code, isMoving],
  );

  return (
    <Marker
      position={[marker.latitude, marker.longitude]}
      icon={icon}
      eventHandlers={{ click: onSelect }}
    >
      <Popup>
                <div className="p-3.5 w-72 space-y-3 font-sans">
                  <div className="flex items-center justify-between border-b border-slate-700/80 pb-2.5">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 shadow-glow-emerald">
                        <Train className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-display font-bold text-sm text-white block">FOIS Rake #{marker.rake_number}</span>
                        <span className="text-[10px] text-slate-400 font-mono">{marker.route_name}</span>
                      </div>
                    </div>
                    <span
                      className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider text-slate-950 shadow-md"
                      style={{ backgroundColor: marker.color_code }}
                    >
                      {marker.status}
                    </span>
                  </div>
                  <div className="space-y-2 text-xs text-slate-300">
                    <div className="flex justify-between bg-obsidian-900/60 p-2 rounded-lg border border-slate-800">
                      <span className="text-slate-400">Commodity Payload:</span>
                      <span className="font-bold text-white">{marker.commodity}</span>
                    </div>
                    <div className="flex justify-between bg-obsidian-900/60 p-2 rounded-lg border border-slate-800">
                      <span className="text-slate-400">Current Location:</span>
                      <span className="font-bold text-emerald-400 font-mono">{marker.current_station_name}</span>
                    </div>
                    <div className="flex justify-between bg-obsidian-900/60 p-2 rounded-lg border border-slate-800">
                      <span className="text-slate-400">Delay Status:</span>
                      <span className={`font-extrabold font-mono ${marker.delay_minutes > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                        {marker.delay_minutes > 0 ? `+${marker.delay_minutes} mins` : 'On Schedule'}
                      </span>
                    </div>
                    <div className="flex justify-between bg-obsidian-900/60 p-2 rounded-lg border border-slate-800">
                      <span className="text-slate-400">Progress:</span>
                      <span className="font-bold text-emerald-400">{marker.progress_pct}%</span>
                    </div>
                  </div>
                  {marker.active_halt_reason && (
                    <div className="badge-neon-amber rounded-xl p-3 flex items-start gap-2.5 text-xs">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold block text-[11px]">Halt Cause Logged:</span>
                        <span className="text-slate-200">{marker.active_halt_reason}</span>
                      </div>
                    </div>
                  )}
                  <div className="pt-2.5 border-t border-slate-700/80 flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-sky-400" /> Live ETA:
                    </span>
                    <span className="font-bold text-emerald-400 text-sm">
                      {hasEta
                        ? `${eta.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (± ${timeUntilEta}min)`
                        : '—'}
                    </span>
                  </div>
                </div>
              </Popup>
    </Marker>
  );
};
