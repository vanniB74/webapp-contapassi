/* ============================================================================
   Contapassi PWA — Sensor Fusion e Activity Classifier (Fase 2-4)
   Fase 4: scalini automatici (accelerometro + barometro), MET dinamico da GPS,
   minuti aerobici.
   ========================================================================== */
import { state, emit, resetLive } from "./store.js";
import { saveProfile, appendStream, appendStateLog, newSessionId, getConfig } from "./db.js";
import { startGPS, stopGPS, lastFixData, onGPS, clearTrack, clearGPSError } from "./gps.js";

const GRAVITY = 9.81, LOW_PASS_ALPHA = 0.2, SOGLIA_STILL_G = 0.18;
const SECONDI_STILL = 10, SECONDI_WALK_TO_STILL = 5, MIN_STEPS_SEQUENCE = 4, STREAM_SAMPLE_MS = 2000;
const INTERVAL_STD = { min: 0.25, max: 2.0 }, INTERVAL_MOT = { min: 0.30, max: 2.5 };
const STAIRS_PEAK_MULT = 1.8, BARO_STAIRS_DELTA_PA = 2.0, SOGLIA_ACCURACY_M = 50;

let active = false, session_id = null, motionHandler = null, wakeLock = null;
let filteredMag = GRAVITY, prevDev = 0, peakState = "idle", peakMaxDev = 0, peakMaxTime = 0;
let lastStepTime = 0, pendingSteps = [], sequenceConfirmed = false, lastValidStepTime = 0;
let stillSince = null, lastStreamSample = 0, deltaPassiSinceSample = 0, deltaScaliniSinceSample = 0;
let manualStairsUntil = 0, recentIntervals = [];
let config = { soglia_veicolo_kmh: 25, durata_veicolo_s: 10, raggio_luoghi_m: 50 };
let speedAboveSince = null, vehicleResumeCadenceSince = null, gpsUnsub = null;
let baroSensor = null, baroPressure = null, baroPressureBaseline = null, stairsAutoUntil = 0;

function params() {
  const p = state.profile || {};
  const motoria = p.modalita === "motoria";
  return { soglia: p.sensibilita_acc ?? 1.2, motoria, fattore_sforzo: p.fattore_sforzo ?? 1.0, passo_cm: p.passo_cm ?? 70, peso_kg: p.peso_kg ?? 70, interval: motoria ? INTERVAL_MOT : INTERVAL_STD };
}

export async function requestMotionPermission() {
  if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
    try { return (await DeviceMotionEvent.requestPermission()) === "granted"; } catch (e) { return false; }
  }
  return true;
}

export async function startSensors() {
  if (active) return;
  const ok = await requestMotionPermission();
  if (!ok) return false;
  active = true;
  session_id = newSessionId();
  state.sessionActive = true; state.sessionId = session_id;
  resetLive(); clearTrack(); clearGPSError();
  config = await getConfig();
  filteredMag = GRAVITY; prevDev = 0; peakState = "idle"; pendingSteps = []; sequenceConfirmed = false;
  lastStepTime = 0; lastValidStepTime = 0; stillSince = performance.now();
  lastStreamSample = 0; deltaPassiSinceSample = 0; deltaScaliniSinceSample = 0; recentIntervals = [];
  speedAboveSince = null; vehicleResumeCadenceSince = null;
  await requestWakeLock();
  if ("DeviceMotionEvent" in window) { motionHandler = (e) => onMotion(e); window.addEventListener("devicemotion", motionHandler); }
  document.addEventListener("visibilitychange", onVisibility); window.addEventListener("blur", onVisibility);
  const gpsOk = startGPS(); state.gpsActive = gpsOk;
  if (gpsOk) gpsUnsub = onGPS(onGPSSample);
  startBarometer();
  transitionTo("still", "avvio sessione"); emit();
  return true;
}

export function stopSensors() {
  if (!active) return;
  writeStreamSample(true);
  active = false; state.sessionActive = false;
  if (motionHandler) { window.removeEventListener("devicemotion", motionHandler); motionHandler = null; }
  document.removeEventListener("visibilitychange", onVisibility); window.removeEventListener("blur", onVisibility);
  if (gpsUnsub) { gpsUnsub(); gpsUnsub = null; }
  stopGPS(); state.gpsActive = false;
  stopBarometer();
  releaseWakeLock();
  transitionTo("still", "stop sessione"); emit();
}

function onMotion(e) {
  if (!active) return;
  const acc = e.accelerationIncludingGravity || e.acceleration;
  if (!acc || acc.x == null) return;
  const x = acc.x || 0, y = acc.y || 0, z = acc.z || 0;
  const mag = Math.sqrt(x*x + y*y + z*z);
  const now = performance.now();
  filteredMag = LOW_PASS_ALPHA * mag + (1 - LOW_PASS_ALPHA) * filteredMag;
  const dev = filteredMag - GRAVITY;
  const absDev = Math.abs(dev);
  const P = params();
  if (absDev < SOGLIA_STILL_G) {
    if (stillSince === null) stillSince = now;
    if (now - stillSince >= SECONDI_STILL * 1000 && state.sensorState !== "still") {
      pendingSteps = []; sequenceConfirmed = false;
      transitionTo("still", "10s micro-movimenti");
    }
  } else { stillSince = null; }
  if (peakState === "idle") {
    if (absDev > P.soglia) { peakState = "rising"; peakMaxDev = absDev; peakMaxTime = now; }
  } else {
    if (absDev > peakMaxDev) { peakMaxDev = absDev; peakMaxTime = now; }
    if (absDev < P.soglia * 0.4) { peakState = "idle"; onStepCandidate(peakMaxTime, P); }
  }
  prevDev = dev;
  if (sequenceConfirmed && lastValidStepTime > 0 && (now - lastValidStepTime) > SECONDI_WALK_TO_STILL * 1000) {
    sequenceConfirmed = false; pendingSteps = [];
  }
  if (now - lastStreamSample > STREAM_SAMPLE_MS) { writeStreamSample(false); lastStreamSample = now; }
}

function onStepCandidate(t, P) {
  if (state.sensorState === "vehicle") return;
  if (performance.now() < manualStairsUntil) { commitStair(t, P); return; }
  const interval = lastStepTime > 0 ? (t - lastStepTime) / 1000 : null;
  let validInterval = true;
  if (interval !== null && (interval < P.interval.min || interval > P.interval.max)) validInterval = false;
  if (!validInterval) { pendingSteps = [t]; sequenceConfirmed = false; lastStepTime = t; return; }
  pendingSteps.push(t); lastStepTime = t;
  if (interval !== null && interval > 0) { recentIntervals.push(interval); if (recentIntervals.length > 8) recentIntervals.shift(); }
  if (!sequenceConfirmed) {
    if (pendingSteps.length >= MIN_STEPS_SEQUENCE) {
      sequenceConfirmed = true;
      for (const ts of pendingSteps) commitStep(ts, P);
      pendingSteps = []; lastValidStepTime = t;
      if (state.sensorState === "still") transitionTo("walking", "sequenza ≥4 passi");
    }
  } else {
    const isStairs = isStairsStep(P);
    if (isStairs) commitStair(t, P); else commitStep(t, P);
    lastValidStepTime = t;
  }
}

function isStairsStep(P) {
  if (performance.now() < stairsAutoUntil) return true;
  if (peakMaxDev > P.soglia * STAIRS_PEAK_MULT) return true;
  return false;
}

function commitStep(t, P) {
  state.live.passi += 1;
  state.live.distanza_m += P.passo_cm / 100;
  state.live.attivo_s += lastStepTime > 0 ? Math.min(2, (t - lastStepTime) / 1000) : 0;
  const met = dynamicMET();
  const ore = lastStepTime > 0 ? Math.min(2, (t - lastStepTime) / 1000) / 3600 : 0.5 / 3600;
  state.live.kcal += met * P.peso_kg * ore * P.fattore_sforzo;
  deltaPassiSinceSample += 1;
  emit();
}

function commitStair(t, P) {
  state.live.scalini += 1; state.live.passi += 1;
  state.live.distanza_m += P.passo_cm / 100;
  state.live.kcal += 7.5 * P.peso_kg * (0.5 / 3600) * P.fattore_sforzo;
  deltaScaliniSinceSample += 1; deltaPassiSinceSample += 1;
  if (state.sensorState !== "stairs") transitionTo("stairs", "scale");
  emit();
}

function cadenzaMET() {
  const spm = cadenzaSpm();
  if (spm < 90) return 2.0; if (spm < 115) return 3.5; if (spm < 130) return 4.5; return 6.0;
}

function dynamicMET() {
  const fix = lastFixData();
  const speed = fix?.speed_kmh;
  if (speed != null && speed > 0) {
    if (speed < 3) return 2.0; if (speed < 5) return 3.0; if (speed < 7) return 4.0; if (speed < 8) return 5.0; return 6.5;
  }
  return cadenzaMET();
}

export function aerobiciMin() { return Math.floor((state.live.attivo_s || 0) / 60); }
export function cadenzaSpm() {
  if (recentIntervals.length === 0) return 0;
  const avg = recentIntervals.reduce((a, b) => a + b, 0) / recentIntervals.length;
  return avg > 0 ? Math.round(60 / avg) : 0;
}

function transitionTo(newState, motivo) {
  const prev = state.sensorState;
  if (prev === newState && motivo !== "avvio sessione") return;
  state.sensorState = newState;
  appendStateLog({ session_id, timestamp: Date.now(), stato_precedente: prev, stato_nuovo: newState, velocita_kmh: 0, cadenza_spm: cadenzaSpm(), motivo, is_demo: false }).catch((e) => console.warn(e));
  emit();
}

function writeStreamSample(final) {
  if (!session_id) return;
  const fix = lastFixData();
  appendStream({ session_id, timestamp: Date.now(), stato: state.sensorState, delta_passi: deltaPassiSinceSample, delta_scalini: deltaScaliniSinceSample, lat: fix?.lat ?? null, lng: fix?.lng ?? null, gps_accuracy_m: fix?.accuracy_m ?? null, speed_kmh: fix?.speed_kmh ?? 0, cadenza_spm: cadenzaSpm(), altitudine_baro: baroPressure, is_demo: false }).catch((e) => console.warn(e));
  deltaPassiSinceSample = 0; deltaScaliniSinceSample = 0;
}

function onGPSSample(sample) {
  if (!active) return;
  const now = performance.now();
  const speed = sample.speed_kmh;
  const accurate = sample.accuracy_m == null || sample.accuracy_m <= SOGLIA_ACCURACY_M;
  if (speed == null) return;
  if (speed >= config.soglia_veicolo_kmh && accurate) {
    if (speedAboveSince === null) speedAboveSince = now;
    if (now - speedAboveSince >= config.durata_veicolo_s * 1000 && state.sensorState !== "vehicle") {
      pendingSteps = []; sequenceConfirmed = false; vehicleResumeCadenceSince = null;
      transitionTo("vehicle", `GPS ${speed.toFixed(1)} km/h per ${config.durata_veicolo_s}s`);
    }
  } else {
    speedAboveSince = null;
    if (state.sensorState === "vehicle") {
      if (cadenzaSpm() > 0) {
        if (vehicleResumeCadenceSince === null) vehicleResumeCadenceSince = now;
        if (now - vehicleResumeCadenceSince >= config.durata_veicolo_s * 1000) {
          transitionTo("walking", `cadenza coerente dopo veicolo`);
          vehicleResumeCadenceSince = null;
        }
      } else { vehicleResumeCadenceSince = null; }
    }
  }
}

function onVisibility() {
  if (!active) return;
  if (document.hidden || !document.hasFocus()) { if (state.sensorState !== "paused_gap") transitionTo("paused_gap", "tab hidden"); }
}

export function startManualStairs(durationMs = 30000) {
  manualStairsUntil = performance.now() + durationMs;
  if (state.sensorState === "still" || state.sensorState === "walking") transitionTo("stairs", "pulsante scale manuali");
  emit();
}
export function stopManualStairs() { manualStairsUntil = 0; transitionTo("still", "fine scale manuali"); emit(); }
export function manualStairsActive() { return performance.now() < manualStairsUntil; }

export async function requestWakeLock() {
  if (!("wakeLock" in navigator)) return;
  try { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener?.("release", () => { wakeLock = null; }); } catch (e) { wakeLock = null; }
}
export async function releaseWakeLock() { try { if (wakeLock) await wakeLock.release(); } catch (e) {} wakeLock = null; }

export function startBarometer() {
  if (typeof BarometricPressureSensor === "undefined") return false;
  try {
    baroSensor = new BarometricPressureSensor({ frequency: 1 });
    baroSensor.addEventListener("reading", () => {
      const p = baroSensor.reading?.pressure; if (p == null) return;
      if (baroPressureBaseline == null) baroPressureBaseline = p;
      const prev = baroPressure; baroPressure = p;
      if (prev != null && Math.abs(p - prev) > BARO_STAIRS_DELTA_PA) {
        stairsAutoUntil = performance.now() + 30000;
        if (state.sensorState === "walking") transitionTo("stairs", "barometro: variazione quota");
      }
    });
    baroSensor.start(); return true;
  } catch (e) { baroSensor = null; return false; }
}
export function stopBarometer() { if (baroSensor) { try { baroSensor.stop(); } catch (e) {} baroSensor = null; } baroPressure = null; baroPressureBaseline = null; }
export function baroAvailable() { return typeof BarometricPressureSensor !== "undefined"; }

export async function calibraConPassi(passiContati, metriPercorsi) {
  if (!passiContati || !metriPercorsi) return null;
  return await saveProfile({ passo_cm: Math.round((metriPercorsi * 100) / passiContati) });
}
export async function calibraCon100m(passiRegistrati) {
  if (!passiRegistrati) return null;
  return await saveProfile({ passo_cm: Math.round((100 * 100) / passiRegistrati) });
}
export async function calibraSensibilita(direzione) {
  const cur = state.profile?.sensibilita_acc ?? 1.2;
  const next = Math.max(0.4, Math.min(3.0, +(cur + (direzione === "alza" ? 0.2 : -0.2)).toFixed(2)));
  return await saveProfile({ sensibilita_acc: next });
}

export function sensorSupport() {
  return { motion: "DeviceMotionEvent" in window, geolocation: "geolocation" in navigator, barometer: baroAvailable(), wakeLock: "wakeLock" in navigator };
}
export function debugState() {
  return { active, session_id, sensorState: state.sensorState, filteredMag: +filteredMag.toFixed(3), peakState, pending: pendingSteps.length, sequenceConfirmed, cadenza: cadenzaSpm(), stairsAuto: performance.now() < stairsAutoUntil, baro: baroPressure };
}
