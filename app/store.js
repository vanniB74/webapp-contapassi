/* ============================================================================
   Contapassi PWA — Store applicativo
   Stato vivo dell'app (profilo, stato sensore, contatori live) e helper
   di calcolo che dipendono solo da S1. Nessun segreto, nessun dato inventato:
   se un dato manca l'app lo dice e lascia il campo vuoto.
   ========================================================================== */
import { getProfile, saveProfile, ensureProfile, todayKey } from "./db.js";

/** Stato vivo (non persistente) dell'app. */
export const state = {
  profile: null,
  ready: false,
  sensorState: "still",     // still | walking | stairs | vehicle | paused_gap
  sessionActive: false,
  live: { passi: 0, scalini: 0, distanza_m: 0, kcal: 0, acqua_ml: 0, veicolo_m: 0, attivo_s: 0 },
  week: [],                 // ultimi 7 giorni da S3 (vuoto in Fase 1)
  online: navigator.onLine,
};

/** Sottoscrittori al cambiamento di stato (pub/sub semplice). */
const listeners = new Set();
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function emit() { for (const fn of listeners) try { fn(state); } catch (e) { console.error(e); } }

/** Inizializza lo store: carica il profilo e i totali di oggi. */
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

/* ---------------- Operazioni su S1 ----------------------------------------- */
export async function updateProfile(patch) {
  state.profile = await saveProfile(patch);
  emit();
  return state.profile;
}

/* ---------------- Obiettivi, acqua, calorie -------------------------------- */

/** Acqua di oggi (chiave content_cache: acqua_YYYY-MM-DD). */
export async function getTodayWater() {
  const { getContent } = await import("./db.js");
  return (await getContent(`acqua_${todayKey()}`, 0)) || 0;
}
export async function addWater(ml = 200) {
  const cur = await getTodayWater();
  const next = Math.max(0, cur + ml);
  const { setContent } = await import("./db.js");
  await setContent(`acqua_${todayKey()}`, next);
  state.live.acqua_ml = next;
  emit();
  return next;
}

/** Obiettivi: passi, acqua, kcal. */
export function goals() {
  const p = state.profile || {};
  const o = p.obiettivi || { passi: 8000, acqua_ml: 2000, kcal: 400 };
  // Variante motoria: obiettivi iniziali più bassi.
  if (p.modalita === "motoria") {
    return {
      passi: Math.round(o.passi * 0.7) || 5600,
      acqua_ml: o.acqua_ml || 2000,
      kcal: Math.round(o.kcal * 0.75) || 300,
    };
  }
  return { ...o };
}

/** Stima della lunghezza del passo da altezza/sesso/età (formula dichiarata).
 *  Nessun valore di ripiego silenzioso: se manca l'altezza restituisce null
 *  e l'app chiede il dato. */
export function stimaPassoCm(altezza_cm, sesso = "", eta = null) {
  if (!altezza_cm) return null;
  // passo ≈ altezza * 0.415 (donna) / 0.413 (uomo), calato leggermente con l'età.
  let k = sesso === "donna" ? 0.415 : sesso === "uomo" ? 0.413 : 0.414;
  let passo = altezza_cm * k;
  if (eta && eta > 65) passo *= 0.96;
  if (eta && eta < 12) passo *= 0.9;
  return Math.round(passo);
}

/** BMR con Mifflin-St Jeor. Restituisce null se mancano i dati. */
export function bmr(p = state.profile) {
  if (!p || !p.peso_kg || !p.altezza_cm || !p.eta) return null;
  const s = p.sesso === "donna" ? -161 : p.sesso === "uomo" ? 5 : 0;
  if (s === 0) return null; // sesso non impostato: non stimare
  return Math.round(10 * p.peso_kg + 6.25 * p.altezza_cm - 5 * p.eta + s);
}

/** Obiettivo idratazione (ml) adattato a peso e attività. */
export function hydrationTarget(p = state.profile) {
  if (!p || !p.peso_kg) return 2000;
  return Math.round(p.peso_kg * 35); // ~35 ml/kg
}

/** Restituisce gli ultimi 7 giorni da S3 (vuoto in Fase 1: nessuno storico). */
async function getWeek() {
  // Fase 5: legge S3 daily_ledger. Per ora restituisce array vuoto di 7 giorni.
  const out = [];
  const oggi = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(oggi);
    d.setDate(oggi.getDate() - i);
    out.push({ data: todayKey(d), passi: 0, stato: "nessuno" });
  }
  return out;
}

/* ---------------- Skin e animazioni ---------------------------------------- */
const SKIN_CLASSES = {
  base: "",
  chiara: "skin-chiara",
  contrasto: "skin-contrasto",
  oro: "skin-oro",
  arancione: "skin-arancione",
  personalizzata: "skin-personalizzata",
};

/** Applica la skin scelta come classe su :root e, per la skin personalizzata,
 *  imposta --hero-img sull'immagine utente con uno strato scuro garantito. */
export function applySkin(skin_id, custom_ref = "") {
  const root = document.documentElement;
  Object.values(SKIN_CLASSES).forEach((c) => c && root.classList.remove(c));
  if (skin_id && SKIN_CLASSES[skin_id]) root.classList.add(SKIN_CLASSES[skin_id]);
  if (skin_id === "personalizzata" && custom_ref) {
    root.style.setProperty("--hero-img", `url("${custom_ref}")`);
  } else {
    root.style.removeProperty("--hero-img");
  }
}

export function applyAnimations(attive) {
  const root = document.documentElement;
  root.classList.toggle("animazioni-off", !attive);
}

/** Preferiti alimenti (S1.preferiti_alimenti). */
export async function togglePreferito(id) {
  const p = state.profile;
  const list = new Set(p.preferiti_alimenti || []);
  if (list.has(id)) list.delete(id); else list.add(id);
  return await updateProfile({ preferiti_alimenti: [...list] });
}
