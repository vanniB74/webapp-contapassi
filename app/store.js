/* ============================================================================
   Contapassi PWA — Store applicativo (Fase 5)
   ========================================================================== */
import { getProfile, saveProfile, ensureProfile, todayKey } from "./db.js";

export const state = {
  profile: null, ready: false, sensorState: "still",
  sessionActive: false, sessionId: null, gpsActive: false, gpsError: null,
  live: { passi: 0, scalini: 0, distanza_m: 0, kcal: 0, acqua_ml: 0, veicolo_m: 0, attivo_s: 0 },
  week: [], online: navigator.onLine,
};

const listeners = new Set();
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function emit() { for (const fn of listeners) try { fn(state); } catch (e) { console.error(e); } }

export async function initStore() {
  state.profile = await ensureProfile();
  state.live.acqua_ml = await getTodayWater();
  state.week = await getWeek();
  state.ready = true;
  applySkin(state.profile.skin_id, state.profile.skin_custom_ref);
  applyAnimations(state.profile.animazioni_attive);
  emit();
  return state.profile;
}

export async function updateProfile(patch) { state.profile = await saveProfile(patch); emit(); return state.profile; }
export function resetLive() { state.live = { passi: 0, scalini: 0, distanza_m: 0, kcal: 0, acqua_ml: state.live.acqua_ml, veicolo_m: 0, attivo_s: 0 }; emit(); }

export async function getTodayWater() { const { getContent } = await import("./db.js"); return (await getContent(`acqua_${todayKey()}`, 0)) || 0; }
export async function addWater(ml = 200) { const cur = await getTodayWater(); const next = Math.max(0, cur + ml); const { setContent } = await import("./db.js"); await setContent(`acqua_${todayKey()}`, next); state.live.acqua_ml = next; emit(); return next; }

export function goals() { const p = state.profile || {}; const o = p.obiettivi || { passi: 8000, acqua_ml: 2000, kcal: 400 }; if (p.modalita === "motoria") return { passi: Math.round(o.passi * 0.7) || 5600, acqua_ml: o.acqua_ml || 2000, kcal: Math.round(o.kcal * 0.75) || 300 }; return { ...o }; }
export function stimaPassoCm(altezza_cm, sesso = "", eta = null) { if (!altezza_cm) return null; let k = sesso === "donna" ? 0.415 : sesso === "uomo" ? 0.413 : 0.414; let passo = altezza_cm * k; if (eta && eta > 65) passo *= 0.96; if (eta && eta < 12) passo *= 0.9; return Math.round(passo); }
export function bmr(p = state.profile) { if (!p || !p.peso_kg || !p.altezza_cm || !p.eta) return null; const s = p.sesso === "donna" ? -161 : p.sesso === "uomo" ? 5 : 0; if (s === 0) return null; return Math.round(10 * p.peso_kg + 6.25 * p.altezza_cm - 5 * p.eta + s); }
export function hydrationTarget(p = state.profile) { if (!p || !p.peso_kg) return 2000; return Math.round(p.peso_kg * 35); }
export function fabbisogno(p = state.profile) { const bmrVal = bmr(p); if (bmrVal == null) return null; const fattore = p?.modalita === "motoria" ? 1.2 : 1.375; return Math.round(bmrVal * fattore); }
export function aerobiciMin() { return Math.floor((state.live.attivo_s || 0) / 60); }
export function bilancio() { const fab = fabbisogno(); const consumate = Math.round(state.live.kcal || 0); const SOGLIA_SICUREZZA = 1200; if (fab == null) return { fabbisogno: null, consumate, deficit: null, sicuro: true, messaggio: "Inserisci peso, altezza, età e sesso per il fabbisogno." }; const targetDeficit = Math.max(300, Math.min(500, fab - SOGLIA_SICUREZZA)); const targetKcal = Math.max(SOGLIA_SICUREZZA, fab - targetDeficit); return { fabbisogno: fab, consumate, target: targetKcal, deficit: targetDeficit, bilancio: fab - consumate, sicuro: targetKcal >= SOGLIA_SICUREZZA, messaggio: "Stima indicativa, per piani alimentari rivolgiti al medico o a un dietista." }; }

async function getWeek() {
  const { getDailyRange } = await import("./db.js");
  const oggi = new Date(); const from = new Date(oggi); from.setDate(oggi.getDate() - 6);
  const fromKey = `${from.getFullYear()}-${String(from.getMonth()+1).padStart(2,"0")}-${String(from.getDate()).padStart(2,"0")}`;
  const toKey = todayKey(oggi);
  let records = []; try { records = await getDailyRange(fromKey, toKey); } catch (e) { records = []; }
  const byDate = {}; for (const r of records) byDate[r.data] = r;
  const out = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(oggi); d.setDate(oggi.getDate() - i); const key = todayKey(d); const rec = byDate[key]; out.push({ data: key, passi: rec?.passi_totali ?? 0, stato: rec?.stato_obiettivo ?? "nessuno" }); }
  return out;
}
export async function getTodayLedger() { const { getDailyLedger } = await import("./db.js"); return await getDailyLedger(todayKey()); }

const SKIN_CLASSES = { base: "", chiara: "skin-chiara", contrasto: "skin-contrasto", oro: "skin-oro", arancione: "skin-arancione", personalizzata: "skin-personalizzata" };
export function applySkin(skin_id, custom_ref = "") { const root = document.documentElement; Object.values(SKIN_CLASSES).forEach((c) => c && root.classList.remove(c)); if (skin_id && SKIN_CLASSES[skin_id]) root.classList.add(SKIN_CLASSES[skin_id]); if (skin_id === "personalizzata" && custom_ref) root.style.setProperty("--hero-img", `url("${custom_ref}")`); else root.style.removeProperty("--hero-img"); }
export function applyAnimations(attive) { document.documentElement.classList.toggle("animazioni-off", !attive); }
export async function togglePreferito(id) { const p = state.profile; const list = new Set(p.preferiti_alimenti || []); if (list.has(id)) list.delete(id); else list.add(id); return await updateProfile({ preferiti_alimenti: [...list] }); }
