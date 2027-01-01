import axios from 'axios';

const API_BASE = '/api';

const getHeaders = () => {
  const token = localStorage.getItem('fb_token') || localStorage.getItem('token') || '';
  return { Authorization: `Bearer ${token}` };
};

export async function triggerSimulationTick() {
  const res = await axios.post(`${API_BASE}/simulation/tick`, {}, {
    headers: getHeaders(),
  });
  return res.data;
}

export async function injectSimulationHalt(journeyId: number, haltMinutes: number = 25, reason: string = "Signal Delay") {
  const res = await axios.post(`${API_BASE}/simulation/inject-halt?journey_id=${journeyId}&halt_minutes=${haltMinutes}&reason=${encodeURIComponent(reason)}`, {}, {
    headers: getHeaders(),
  });
  return res.data;
}

export async function updateSimulationSpeed(journeyId: number, speedKmh: number, weatherFactor: number = 1.0) {
  const res = await axios.post(`${API_BASE}/simulation/update-speed?journey_id=${journeyId}&speed_kmh=${speedKmh}&weather_factor=${weatherFactor}`, {}, {
    headers: getHeaders(),
  });
  return res.data;
}

export async function resetSimulation() {
  const res = await axios.post(`${API_BASE}/simulation/reset`, {}, {
    headers: getHeaders(),
  });
  return res.data;
}
