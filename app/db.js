/* ============================================================================
   Contapassi PWA — Data Access Layer (DAL) (Fase 5)
   ========================================================================== */
export const DB_NAME = "contapassi";
export const DB_VERSION = 2;

export const SILOS = {
  S1: "user_profile", S2_STREAM: "active_stream", S2_STATE: "state_log",
  S3_LEDGER: "daily_ledger", S3_MAPS: "daily_maps",
  S4_DEMO: "pivot_demo", S4_CONTENT: "content_cache", S4_FOOD: "food_cache",
};

let _db = null;

export function openDB() {
  if (_db) return Promise.resolve(_db);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (ev) => {
      const db = ev.target.result; const oldVersion = ev.oldVersion;
      if (!db.objectStoreNames.contains(SILOS.S1)) db.createObjectStore(SILOS.S1, { keyPath: "id" });
      if (db.objectStoreNames.contains(SILOS.S2_STREAM) && oldVersion < 2) db.deleteObjectStore(SILOS.S2_STREAM);
      if (!db.objectStoreNames.contains(SILOS.S2_STREAM)) {
        const s = db.createObjectStore(SILOS.S2_STREAM, { keyPath: "id", autoIncrement: true });
        s.createIndex("session", "session_id", { unique: false }); s.createIndex("ts", "timestamp", { unique: false }); s.createIndex("stato", "stato", { unique: false });
      }
      if (!db.objectStoreNames.contains(SILOS.S2_STATE)) { const s = db.createObjectStore(SILOS.S2_STATE, { keyPath: "id", autoIncrement: true }); s.createIndex("session", "session_id", { unique: false }); s.createIndex("ts", "timestamp", { unique: false }); }
      if (!db.objectStoreNames.contains(SILOS.S3_LEDGER)) db.createObjectStore(SILOS.S3_LEDGER, { keyPath: "data" });
      if (!db.objectStoreNames.contains(SILOS.S3_MAPS)) db.createObjectStore(SILOS.S3_MAPS, { keyPath: "data" });
      if (!db.objectStoreNames.contains(SILOS.S4_DEMO)) { const s = db.createObjectStore(SILOS.S4_DEMO, { keyPath: "id", autoIncrement: true }); s.createIndex("demo", "is_demo", { unique: false }); }
      if (!db.objectStoreNames.contains(SILOS.S4_CONTENT)) db.createObjectStore(SILOS.S4_CONTENT, { keyPath: "chiave" });
      if (!db.objectStoreNames.contains(SILOS.S4_FOOD)) { const s = db.createObjectStore(SILOS.S4_FOOD, { keyPath: "id" }); s.createIndex("nome", "nome", { unique: false }); }
    };
    req.onsuccess = () => { _db = req.result; resolve(_db); };
    req.onerror = () => reject(req.error);
  });
}

function tx(store, mode = "readonly") { return openDB().then((db) => db.transaction(store, mode).objectStore(store)); }
function reqToPromise(req) { return new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); }); }

export const DEFAULT_PROFILE = { id: 1, nome: "", eta: null, sesso: "", altezza_cm: null, peso_kg: null, zona: "", modalita: "standard", passo_cm: 70, sensibilita_acc: 1.2, fattore_sforzo: 1.0, alzata_scalino_cm: 17, obiettivi: { passi: 8000, acqua_ml: 2000, kcal: 400 }, avatar_tipo: "initials", avatar_ref: "", skin_id: "base", skin_custom_ref: "", animazioni_attive: true, preferiti_alimenti: [], install_uuid: "", registrato: false, access_token: "", is_demo: false, created_at: 0, updated_at: 0 };
export async function getProfile() { const store = await tx(SILOS.S1); const rec = await reqToPromise(store.get(1)); return rec ? { ...DEFAULT_PROFILE, ...rec } : null; }
export async function saveProfile(patch) { const cur = (await getProfile()) || { ...DEFAULT_PROFILE }; const next = { ...cur, ...patch, id: 1, updated_at: Date.now() }; if (!next.created_at) next.created_at = Date.now(); if (!next.install_uuid) next.install_uuid = genUUID(); const store = await tx(SILOS.S1, "readwrite"); await reqToPromise(store.put(next)); return next; }
export async function ensureProfile() { let p = await getProfile(); if (!p) p = await saveProfile({ ...DEFAULT_PROFILE }); if (!p.install_uuid) p = await saveProfile({ install_uuid: genUUID() }); return p; }

let _sessionCounter = 0;
export function newSessionId() { _sessionCounter += 1; return `s_${Date.now()}_${_sessionCounter}`; }
export async function appendStream(sample) { const store = await tx(SILOS.S2_STREAM, "readwrite"); await reqToPromise(store.put(sample)); }
export async function appendStateLog(entry) { const store = await tx(SILOS.S2_STATE, "readwrite"); await reqToPromise(store.put(entry)); }
export async function clearStream(session_id) { return openDB().then((db) => new Promise((resolve, reject) => { const t = db.transaction(SILOS.S2_STREAM, "readwrite"); const store = t.objectStore(SILOS.S2_STREAM); const idx = store.index("ts"); const req = idx.openCursor(IDBKeyRange.bound(0, Date.now() + 1)); req.onsuccess = () => { const cur = req.result; if (cur) { if (!session_id || cur.value.session_id === session_id) cur.delete(); cur.continue(); } }; t.oncomplete = () => resolve(); t.onerror = () => reject(t.error); })); }

export const DEFAULT_CONFIG = { soglia_veicolo_kmh: 25, durata_veicolo_s: 10, raggio_luoghi_m: 50, modalita_demo_attiva: false, registrazione_obbligatoria: false };
export async function getConfig() { const stored = await getContent("config", {}); return { ...DEFAULT_CONFIG, ...(stored || {}) }; }

export async function getContent(key, fallback = null) { const store = await tx(SILOS.S4_CONTENT); const rec = await reqToPromise(store.get(key)); return rec ? rec.valore : fallback; }
export async function setContent(key, valore) { const store = await tx(SILOS.S4_CONTENT, "readwrite"); await reqToPromise(store.put({ chiave: key, valore, updated_at: Date.now() })); }

/* S3: daily_ledger & daily_maps (Fase 5) */
export async function getDailyLedger(data) { const store = await tx(SILOS.S3_LEDGER); return await reqToPromise(store.get(data)); }
export async function getDailyRange(from, to) { return openDB().then((db) => new Promise((resolve, reject) => { const t = db.transaction(SILOS.S3_LEDGER, "readonly"); const store = t.objectStore(SILOS.S3_LEDGER); const out = []; const req = store.openCursor(IDBKeyRange.bound(from, to)); req.onsuccess = () => { const cur = req.result; if (cur) { out.push(cur.value); cur.continue(); } }; t.oncomplete = () => resolve(out); t.onerror = () => reject(t.error); })); }
export async function saveDailyLedger(record) { const store = await tx(SILOS.S3_LEDGER, "readwrite"); await reqToPromise(store.put(record)); return record; }
export async function saveDailyMap(data, dataURL) { const store = await tx(SILOS.S3_MAPS, "readwrite"); await reqToPromise(store.put({ data, img: dataURL, created_at: Date.now() })); }
export async function getDailyMap(data) { const store = await tx(SILOS.S3_MAPS); const rec = await reqToPromise(store.get(data)); return rec ? rec.img : null; }
export async function getStreamBySession(session_id) { return openDB().then((db) => new Promise((resolve, reject) => { const t = db.transaction(SILOS.S2_STREAM, "readonly"); const store = t.objectStore(SILOS.S2_STREAM); const idx = store.index("session"); const out = []; const req = idx.openCursor(IDBKeyRange.only(session_id)); req.onsuccess = () => { const cur = req.result; if (cur) { out.push(cur.value); cur.continue(); } }; t.oncomplete = () => resolve(out); t.onerror = () => reject(t.error); })); }

export function genUUID() { if (crypto && crypto.randomUUID) return crypto.randomUUID(); const b = new Uint8Array(16); (crypto.getRandomValues || (() => b))(b); b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80; const h = [...b].map((x) => x.toString(16).padStart(2, "0")); return `${h.slice(0,4).join("")}-${h.slice(4,6).join("")}-${h.slice(6,8).join("")}-${h.slice(8,10).join("")}-${h.slice(10,16).join("")}`; }
export function todayKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
