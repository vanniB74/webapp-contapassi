/* Contapassi PWA — Dati demo e seeding (Fase 8) */
import { openDB, SILOS, todayKey } from "./db.js";

const DEMO_PROFILE = { id: 99, nome: "Demo Utente", eta: 45, sesso: "uomo", altezza_cm: 178, peso_kg: 82, zona: "Roma", modalita: "standard", passo_cm: 74, sensibilita_acc: 1.2, fattore_sforzo: 1.0, alzata_scalino_cm: 17, obiettivi: { passi: 8000, acqua_ml: 2000, kcal: 400 }, avatar_tipo: "initials", skin_id: "base", animazioni_attive: true, install_uuid: "demo-uuid", registrato: false, is_demo: true };

function demoDays() {
  const days = []; const oggi = new Date();
  for (let i = 0; i < 7; i++) { const d = new Date(oggi); d.setDate(oggi.getDate() - i); const key = todayKey(d); const passi = 4000 + Math.floor(Math.random() * 5000);
    days.push({ data: key, passi_totali: passi, distanza_piedi_m: passi * 0.74, distanza_veicolo_m: 0, scalini_totali: Math.floor(passi / 100), kcal_attive: Math.round(passi * 0.04), bmr_giornaliero: 1780, minuti_aerobici: Math.floor(passi / 120), acqua_ml: 1400, stato_obiettivo: passi >= 8000 ? "raggiunto" : passi >= 4000 ? "meta" : "non_raggiunto", sensor_verified: false, sessioni_consolidate: [`demo_s_${i}`], tracciato: [], luoghi: [], mappa_snapshot_ref: null, is_demo: true }); }
  return days;
}

export function isDemoBlocked() { return false; }
export async function seedDemo() {
  const db = await openDB(); const t = db.transaction(SILOS.S4_DEMO, "readwrite"); const store = t.objectStore(SILOS.S4_DEMO);
  await new Promise((r) => { const q = store.put(DEMO_PROFILE); q.onsuccess = r; q.onerror = r; });
  for (const day of demoDays()) { await new Promise((r) => { const q = store.put({ ...day, id: `demo_day_${day.data}` }); q.onsuccess = r; q.onerror = r; }); }
  return new Promise((r) => { t.oncomplete = () => r({ ok: true, seeded: demoDays().length + 1 }); t.onerror = () => r({ ok: false }); });
}
export async function clearDemo() {
  const db = await openDB(); return new Promise((resolve) => { const t = db.transaction(SILOS.S4_DEMO, "readwrite"); const req = t.objectStore(SILOS.S4_DEMO).clear(); req.onsuccess = () => resolve({ ok: true }); req.onerror = () => resolve({ ok: false }); });
}
export async function countDemo() {
  const db = await openDB(); return new Promise((resolve) => { const req = db.transaction(SILOS.S4_DEMO, "readonly").objectStore(SILOS.S4_DEMO).count(); req.onsuccess = () => resolve(req.result); req.onerror = () => resolve(0); });
}
