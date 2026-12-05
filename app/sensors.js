/* ============================================================================
   Contapassi PWA — Sensor Fusion e Activity Classifier (stub Fase 1)
   Primo anello della pipeline (event-driven, unidirezionale).
   Input: DeviceMotion, barometro, geolocalizzazione + parametri S1.
   Output: scrittura incrementale su S2 con stato still|walking|stairs|vehicle|paused_gap.

   Fase 1: implementa lo scheletro, il rilevamento "still" (telefono fermo),
   la gestione del permesso DeviceMotion su iOS, Wake Lock, paused_gap quando
   il tab è hidden. Il conteggio passi reale (peak detection, validazione,
   sequenza di ≥4 passi, recupero dei primi) arriva in Fase 2.
   Regola di integrità già applicata: stato still → delta_passi = 0.
   ========================================================================== */
import { state, emit } from "./store.js";
import { saveProfile } from "./db.js";

const SOGLIA_STILL_G = 0.18;   // micro-movimento oltre gravità → considerato fermo sotto questa soglia
const SECONDI_STILL = 10;      // 10s di micro-movimenti → stato still

let motioneHandler = null;
let wakeLock = null;
let lastMotion = { t: 0, mag: 1 };
let stillSince = null;
let active = false;

/** Attiva il permesso DeviceMotion su iOS (richiede gesto utente). */
export async function requestMotionPermission() {
  if (typeof DeviceMotionEvent !== "undefined" &&
      typeof DeviceMotionEvent.requestPermission === "function") {
    try {
      const res = await DeviceMotionEvent.requestPermission();
      return res === "granted";
    } catch (e) { return false; }
  }
  return true; // non iOS: permesso implicito
}

/** Attiva il rilevamento (Fase 1: solo stato still + paused_gap). */
export async function startSensors() {
  if (active) return;
  active = true;
  state.sessionActive = true;

  // Wake Lock per tenere lo schermo acceso (limite onesto: a schermo spento
  // i sensori vengono sospesi dal browser → paused_gap).
  await requestWakeLock();

  if ("DeviceMotionEvent" in window) {
    motioneHandler = (e) => onMotion(e);
    window.addEventListener("devicemotion", motioneHandler);
  }
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("blur", onVisibility);
}

export function stopSensors() {
  active = false;
  state.sessionActive = false;
  if (motioneHandler) {
    window.removeEventListener("devicemotion", motioneHandler);
    motioneHandler = null;
  }
  document.removeEventListener("visibilitychange", onVisibility);
  window.removeEventListener("blur", onVisibility);
  releaseWakeLock();
  setSensorState("still");
}

/** Gestore accelerometro: Fase 1 rileva solo "fermo". */
function onMotion(e) {
  const acc = e.accelerationIncludingGravity || e.acceleration;
  if (!acc) return;
  const x = acc.x || 0, y = acc.y || 0, z = acc.z || 0;
  const mag = Math.sqrt(x * x + y * y + z * z);
  const now = performance.now();
  const delta = Math.abs(mag - 9.81);
  lastMotion = { t: now, mag };

  // Micro-movimenti sotto soglia per SECONDI_STILL → still (delta_passi = 0)
  if (delta < SOGLIA_STILL_G) {
    if (stillSince === null) stillSince = now;
    if (now - stillSince >= SECONDI_STILL * 1000) {
      setSensorState("still");
    }
  } else {
    stillSince = null;
    // Fase 2 aggiungerà peak detection e validazione del passo.
    // Per ora non contiamo passi: l'interfaccia mostra "in attesa di calibrazione".
  }
}

function onVisibility() {
  if (document.hidden || !document.hasFocus()) {
    // Schermo non visibile: il browser sospende sensori e GPS → paused_gap.
    if (active) setSensorState("paused_gap");
  }
}

/** Imposta lo stato reale mostrato dall'interfaccia (mai un valore fisso). */
function setSensorState(s) {
  if (state.sensorState === s) return;
  state.sensorState = s;
  // Regola 1: stato still/vehicle/paused_gap → delta passi e scalini = 0.
  if (s === "still" || s === "vehicle" || s === "paused_gap") {
    // Nessun incremento (in Fase 2 qui si scrive delta=0 su S2).
  }
  emit();
}

export async function requestWakeLock() {
  if (!("wakeLock" in navigator)) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener?.("release", () => { wakeLock = null; });
  } catch (e) { wakeLock = null; }
}
export async function releaseWakeLock() {
  try { if (wakeLock) await wakeLock.release(); } catch (e) {}
  wakeLock = null;
}

/** Calibrazione guidata (Fase 2): l'utente cammina un tratto noto. */
export async function calibraConTratto(passiNoto, metriNoto) {
  if (!passiNoto || !metriNoto) return null;
  const passoCm = Math.round((metriNoto * 100) / passiNoto);
  const patch = { passo_cm: passoCm };
  // Aggiorna anche la sensibilità in base alla varianza osservata (placeholder).
  return await saveProfile(patch);
}

/** Stato del supporto sensori (per messaggi onesti all'utente). */
export function sensorSupport() {
  return {
    motion: "DeviceMotionEvent" in window,
    geolocation: "geolocation" in navigator,
    barometer: "Barometer" in window || (typeof BarometricPressureSensor !== "undefined"),
    wakeLock: "wakeLock" in navigator,
  };
}
