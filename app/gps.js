/* ============================================================================
   Contapassi PWA — GPS e tracciato (Fase 3)
   Geolocalizzazione reale in tempo reale: watchPosition ad alta precisione.
   Traccia i punti (lat/lng/speed/accuracy) per la mappa e per il rilevamento
   veicolo. Nessun dato inventato: se il GPS è muto o l'accuracy è scarsa,
   l'app lo dice e lascia i campi vuoti.
   ========================================================================== */
import { state, emit } from "./store.js";

let watchId = null;
let trackPoints = [];
let lastFix = null;
let gpsListeners = new Set();

export function startGPS() {
  if (!("geolocation" in navigator)) return false;
  if (watchId !== null) return true;
  watchId = navigator.geolocation.watchPosition(onPosition, onError,
    { enableHighAccuracy: true, maximumAge: 1000, timeout: 15000 });
  return true;
}

export function stopGPS() {
  if (watchId !== null) { navigator.geolocation.clearWatch(watchId); watchId = null; }
  lastFix = null;
}

export function lastFixData() { return lastFix; }
export function trackData() { return trackPoints.slice(); }
export function clearTrack() { trackPoints = []; lastFix = null; }
export function onGPS(fn) { gpsListeners.add(fn); return () => gpsListeners.delete(fn); }

function emitGPS(sample) { for (const fn of gpsListeners) try { fn(sample); } catch (e) { console.error(e); } }

function onPosition(pos) {
  const { latitude, longitude, accuracy, speed } = pos.coords;
  const speed_kmh = speed != null && !isNaN(speed) ? speed * 3.6 : null;
  const sample = { lat: latitude, lng: longitude, accuracy_m: accuracy, speed_kmh, ts: Date.now() };
  lastFix = sample;
  trackPoints.push({ ...sample, stato: state.sensorState });
  emitGPS(sample);
}

function onError(err) {
  if (err.code === err.PERMISSION_DENIED) state.gpsError = "Permesso geolocalizzazione negato";
  else if (err.code === err.POSITION_UNAVAILABLE) state.gpsError = "Posizione non disponibile";
  else if (err.code === err.TIMEOUT) state.gpsError = "GPS: timeout";
  else state.gpsError = "GPS: errore";
  emit();
}

export function clearGPSError() { state.gpsError = null; emit(); }

export function distanceM(a, b) {
  if (!a || !b) return 0;
  const R = 6371000;
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLng = (b.lng - a.lng) * Math.PI / 180;
  const la1 = a.lat * Math.PI / 180, la2 = b.lat * Math.PI / 180;
  const h = Math.sin(dLat/2)**2 + Math.cos(la1)*Math.cos(la2)*Math.sin(dLng/2)**2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

export function gpsSupport() { return "geolocation" in navigator; }
