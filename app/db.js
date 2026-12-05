/* ============================================================================
   Contapassi PWA — Data Access Layer (DAL)
   Quattro silos separati (S1, S2, S3, S4 locale). Nessuna pagina legge o
   scrive direttamente i sensori: ogni pagina parla solo con i silos assegnati
   tramite questo DAL tipizzato. Fase 1: implementa S1 (user_profile) per
   esteso; S2/S3/S4 locale sono definiti come object stores pronti per le fasi
   successive, con le stesse regole di isolamento.
   ========================================================================== */
export const DB_NAME = "contapassi";
export const DB_VERSION = 1;

export const SILOS = {
  S1: "user_profile",
  S2_STREAM: "active_stream",
  S2_STATE: "state_log",
  S3_LEDGER: "daily_ledger",
  S3_MAPS: "daily_maps",
  S4_DEMO: "pivot_demo",
  S4_CONTENT: "content_cache",
  S4_FOOD: "food_cache",
};

let _db = null;

export function openDB() {
  if (_db) return Promise.resolve(_db);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (ev) => {
      const db = ev.target.result;
      if (!db.objectStoreNames.contains(SILOS.S1)) {
        db.createObjectStore(SILOS.S1, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(SILOS.S2_STREAM)) {
        const s = db.createObjectStore(SILOS.S2_STREAM, { keyPath: "session_id" });
        s.createIndex("ts", "timestamp", { unique: false });
        s.createIndex("stato", "stato", { unique: false });
      }
      if (!db.objectStoreNames.contains(SILOS.S2_STATE)) {
        const s = db.createObjectStore(SILOS.S2_STATE, { keyPath: "id", autoIncrement: true });
        s.createIndex("session", "session_id", { unique: false });
        s.createIndex("ts", "timestamp", { unique: false });
      }
      if (!db.objectStoreNames.contains(SILOS.S3_LEDGER)) {
        db.createObjectStore(SILOS.S3_LEDGER, { keyPath: "data" });
      }
      if (!db.objectStoreNames.contains(SILOS.S3_MAPS)) {
        db.createObjectStore(SILOS.S3_MAPS, { keyPath: "data" });
      }
      if (!db.objectStoreNames.contains(SILOS.S4_DEMO)) {
        const s = db.createObjectStore(SILOS.S4_DEMO, { keyPath: "id", autoIncrement: true });
        s.createIndex("demo", "is_demo", { unique: false });
      }
      if (!db.objectStoreNames.contains(SILOS.S4_CONTENT)) {
        db.createObjectStore(SILOS.S4_CONTENT, { keyPath: "chiave" });
      }
      if (!db.objectStoreNames.contains(SILOS.S4_FOOD)) {
        const s = db.createObjectStore(SILOS.S4_FOOD, { keyPath: "id" });
        s.createIndex("nome", "nome", { unique: false });
      }
    };
    req.onsuccess = () => { _db = req.result; resolve(_db); };
    req.onerror = () => reject(req.error);
  });
}

function tx(store, mode = "readonly") {
  return openDB().then((db) => {
    const t = db.transaction(store, mode);
    return t.objectStore(store);
  });
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const DEFAULT_PROFILE = {
  id: 1,
  nome: "",
  eta: null,
  sesso: "",
  altezza_cm: null,
  peso_kg: null,
  zona: "",
  modalita: "standard",
  passo_cm: 70,
  sensibilita_acc: 1.2,
  fattore_sforzo: 1.0,
  alzata_scalino_cm: 17,
  obiettivi: { passi: 8000, acqua_ml: 2000, kcal: 400 },
  avatar_tipo: "initials",
  avatar_ref: "",
  skin_id: "base",
  skin_custom_ref: "",
  animazioni_attive: true,
  preferiti_alimenti: [],
  install_uuid: "",
  registrato: false,
  access_token: "",
  is_demo: false,
  created_at: 0,
  updated_at: 0,
};

export async function getProfile() {
  const store = await tx(SILOS.S1);
  const rec = await reqToPromise(store.get(1));
  return rec ? { ...DEFAULT_PROFILE, ...rec } : null;
}

export async function saveProfile(patch) {
  const cur = (await getProfile()) || { ...DEFAULT_PROFILE };
  const next = { ...cur, ...patch, id: 1, updated_at: Date.now() };
  if (!next.created_at) next.created_at = Date.now();
  if (!next.install_uuid) next.install_uuid = genUUID();
  const store = await tx(SILOS.S1, "readwrite");
  await reqToPromise(store.put(next));
  return next;
}

export async function ensureProfile() {
  let p = await getProfile();
  if (!p) {
    p = await saveProfile({ ...DEFAULT_PROFILE });
  }
  if (!p.install_uuid) {
    p = await saveProfile({ install_uuid: genUUID() });
  }
  return p;
}

export async function getContent(key, fallback = null) {
  const store = await tx(SILOS.S4_CONTENT);
  const rec = await reqToPromise(store.get(key));
  return rec ? rec.valore : fallback;
}
export async function setContent(key, valore) {
  const store = await tx(SILOS.S4_CONTENT, "readwrite");
  await reqToPromise(store.put({ chiave: key, valore, updated_at: Date.now() }));
}

export function genUUID() {
  if (crypto && crypto.randomUUID) return crypto.randomUUID();
  const b = new Uint8Array(16);
  (crypto.getRandomValues || (() => b))(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0"));
  return `${h.slice(0,4).join("")}-${h.slice(4,6).join("")}-${h.slice(6,8).join("")}-${h.slice(8,10).join("")}-${h.slice(10,16).join("")}`;
}

export function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const g = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${g}`;
}
