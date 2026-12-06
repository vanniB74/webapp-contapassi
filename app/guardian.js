/* Contapassi PWA — Guardian e Integrity Watchdog (Fase 8) */
import { state } from "./store.js";
import { reportError } from "./api.js";

let lastCheck = 0;
const CHECK_INTERVAL = 10000;

export async function guardianCheck() {
  if (!state.sessionActive) return;
  const now = performance.now();
  if (now - lastCheck < CHECK_INTERVAL) return;
  lastCheck = now;
  const anomalies = [];
  if (state.gpsError) anomalies.push({ settore: "gps", gravita: "avviso", messaggio: state.gpsError, suggested_fix: "Verifica i permessi di geolocalizzazione." });
  if (state.profile?.is_demo) anomalies.push({ settore: "integrita", gravita: "grave", messaggio: "Profilo demo attivo.", suggested_fix: "Disattivare la modalità demo dal P6." });
  if (state.sessionActive && state.live.passi > 100 && !("DeviceMotionEvent" in window)) anomalies.push({ settore: "sensori", gravita: "grave", messaggio: "Passi senza accelerometro.", suggested_fix: "Verificare il supporto DeviceMotion." });
  for (const a of anomalies) { await reportError({ ...a, stack: a.messaggio, install_uuid: state.profile?.install_uuid || "unknown" }).catch(() => {}); }
  return anomalies;
}

export function isSensorVerified() { return !state.profile?.is_demo && state.sessionId != null; }

let guardianTimer = null;
export function startGuardian() { if (guardianTimer) return; guardianTimer = setInterval(() => guardianCheck().catch(() => {}), CHECK_INTERVAL); }
export function stopGuardian() { if (guardianTimer) { clearInterval(guardianTimer); guardianTimer = null; } }

export function guardianStatus() {
  return { active: guardianTimer !== null, lastCheck, sensorVerified: isSensorVerified(), isDemo: state.profile?.is_demo || false, sensorState: state.sensorState, gpsError: state.gpsError };
}
