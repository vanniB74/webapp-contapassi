/* ============================================================================
   Contapassi PWA — Backend (Fase 7) con Google OAuth
   Server Node zero-dipendenze: serve la PWA statica + le API.
   GOOGLE_CLIENT_ID è pubblico (va nel frontend). Il Client Secret NON è nel codice.
   ========================================================================== */
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join, extname, normalize } from "node:path";
import { randomBytes, pbkdf2Sync, createHash, randomUUID, timingSafeEqual } from "node:crypto";

const PORT = process.env.PORT || 3000;
const HOST = "0.0.0.0";
const DATA_DIR = process.env.DATA_DIR || "./data";
const STATIC_DIR = process.env.STATIC_DIR || "./public";
const SETUP_TOKEN = process.env.SETUP_TOKEN || "";
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || "198365605768-04fs0v2frm8uqdl0e9ds47j2v89t09od.apps.googleusercontent.com";
const IS_PROD = process.env.NODE_ENV === "production";

await mkdir(DATA_DIR, { recursive: true });

async function loadJSON(name, fallback) { try { return JSON.parse(await readFile(join(DATA_DIR, name + ".json"), "utf8")); } catch { return fallback; } }
async function saveJSON(name, data) { await writeFile(join(DATA_DIR, name + ".json"), JSON.stringify(data, null, 2)); }

const PBKDF2_ITERS = 100000, PBKDF2_KEYLEN = 32, DIG = "sha256";
function hashPassword(pw) { const salt = randomBytes(16); const h = pbkdf2Sync(pw, salt, PBKDF2_ITERS, PBKDF2_KEYLEN, DIG); return `pbkdf2$${PBKDF2_ITERS}$${salt.toString("hex")}$${h.toString("hex")}`; }
function verifyPassword(pw, stored) { try { const [, iters, sh, hh] = stored.split("$"); const h = pbkdf2Sync(pw, Buffer.from(sh, "hex"), +iters, PBKDF2_KEYLEN, DIG); const a = Buffer.from(hh, "hex"); return a.length === h.length && timingSafeEqual(a, h); } catch { return false; } }
const hashOTP = (c) => createHash("sha256").update(c).digest("hex");
const genOTP = () => String(Math.floor(100000 + Math.random() * 900000));
const genRecoveryCodes = (n = 10) => Array.from({ length: n }, () => randomBytes(6).toString("hex"));
const hashRecovery = (c) => createHash("sha256").update(c).digest("hex");

const sessions = new Map();
function makeSession() { const t = randomUUID(); sessions.set(t, { created: Date.now() }); return t; }
function getSession(t) { if (!t) return null; const s = sessions.get(t); if (!s) return null; if (Date.now() - s.created > 86400000) { sessions.delete(t); return null; } return s; }
const loginAttempts = new Map(); const otpRequests = [];

function json(res, code, data, extra = {}) { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*", ...extra }); res.end(JSON.stringify(data)); }
function readBody(req) { return new Promise((r) => { let d = ""; req.on("data", (c) => d += c); req.on("end", () => { try { r(d ? JSON.parse(d) : {}); } catch { r({}); } }); }); }
function getCookie(req, name) { const m = (req.headers.cookie || "").match(new RegExp(`${name}=([^;]+)`)); return m ? m[1] : null; }
function getIP(req) { return req.headers["x-forwarded-for"]?.split(",")[0] || req.socket.remoteAddress || "?"; }

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".ico": "image/x-icon", ".svg": "image/svg+xml", ".pdf": "application/pdf" };
async function serveStatic(req, res, p) { p = (p === "/" ? "/index.html" : p); p = normalize(p).replace(/^(\.\.[/\\])+/, ""); const fp = join(STATIC_DIR, p); try { const data = await readFile(fp); res.writeHead(200, { "Content-Type": MIME[extname(fp)] || "application/octet-stream", "Cache-Control": "no-cache" }); res.end(data); } catch { try { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); res.end(await readFile(join(STATIC_DIR, "index.html"))); } catch { json(res, 404, { error: "not found" }); } } }

async function verifyGoogleToken(idToken) { if (!GOOGLE_CLIENT_ID) return { ok: false, error: "Google Client ID non configurato" }; try { const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`); if (!r.ok) return { ok: false, error: "Token non valido" }; const i = await r.json(); if (i.aud !== GOOGLE_CLIENT_ID) return { ok: false, error: "Destinatario non valido" }; if (i.exp && Date.now() / 1000 > +i.exp) return { ok: false, error: "Token scaduto" }; return { ok: true, email: i.email }; } catch { return { ok: false, error: "Verifica fallita" }; } }

const DEFAULT_CONTENT = { webmaster_public: { nome: "", foto: "", telefono: "", email: "", sito: "" }, manuale: "Manuale Contapassi.", faq: [{ q: "Come conta i passi?", a: "Accelerometro + validazione ≥4 passi." }], ricette: [] };
let content = await loadJSON("content", DEFAULT_CONTENT);
let webmaster = await loadJSON("webmaster", { setup_completed: false, account: null });
let stats = await loadJSON("stats", { install_uuids: {}, total_users: 0, steps_aggregated: 0 });
let errors = await loadJSON("errors", { logs: [] });
let config = await loadJSON("config", { soglia_veicolo_kmh: 25, durata_veicolo_s: 10, raggio_luoghi_m: 50, modalita_demo_attiva: false, registrazione_obbligatoria: false });

const server = createServer(async (req, res) => { const url = new URL(req.url, `http://${HOST}`); const path = url.pathname, method = req.method; if (method === "OPTIONS") { res.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST", "Access-Control-Allow-Headers": "Content-Type,X-Setup-Token" }); res.end(); return; } if (path.startsWith("/api/")) { try { await handleAPI(req, res, path, method); } catch (e) { console.error(e); json(res, 500, { error: "internal" }); } return; } await serveStatic(req, res, path); });

async function handleAPI(req, res, path, method) {
  const body = method === "POST" ? await readBody(req) : {};
  if (path === "/api/setup/status" && method === "GET") return json(res, 200, { setup_completed: webmaster.setup_completed });
  if (path === "/api/config" && method === "GET") return json(res, 200, { google_client_id: GOOGLE_CLIENT_ID, registrazione_obbligatoria: config.registrazione_obbligatoria });
  if (path === "/api/setup" && method === "POST") { if (webmaster.setup_completed) return json(res, 409, { error: "Setup già completato" }); if (!SETUP_TOKEN || req.headers["x-setup-token"] !== SETUP_TOKEN) return json(res, 403, { error: "SETUP_TOKEN non valido" }); const { nome, foto, telefono, email, sito, password } = body; if (!nome || !password || !email) return json(res, 400, { error: "Nome, email e password obbligatori" }); const codes = genRecoveryCodes(10); webmaster = { setup_completed: true, account: { nome, foto: foto || "", telefono: telefono || "", email, sito: sito || "", password_hash: hashPassword(password), recovery_codes: codes.map(hashRecovery) } }; await saveJSON("webmaster", webmaster); content.webmaster_public = { nome, foto: foto || "", telefono: telefono || "", email, sito: sito || "" }; await saveJSON("content", content); return json(res, 200, { ok: true, recovery_codes: codes }); }
  if (path === "/api/login" && method === "POST") { const ip = getIP(req); const atts = (loginAttempts.get(ip) || []).filter((a) => Date.now() - a.t < 900000); if (atts.length >= 5) return json(res, 429, { error: "Troppi tentativi (15 min)" }); atts.push({ t: Date.now() }); loginAttempts.set(ip, atts); if (!webmaster.setup_completed) return json(res, 403, { error: "Setup non completato" }); if (!verifyPassword(body.password || "", webmaster.account.password_hash)) return json(res, 401, { error: "Password non valida" }); const t = makeSession(); res.setHeader("Set-Cookie", `session=${t}; HttpOnly; Path=/; SameSite=Strict; Max-Age=86400${IS_PROD ? "; Secure" : ""}`); return json(res, 200, { ok: true }); }
  if (path === "/api/logout" && method === "POST") { const t = getCookie(req, "session"); if (t) sessions.delete(t); res.setHeader("Set-Cookie", "session=; HttpOnly; Path=/; Max-Age=0"); return json(res, 200, { ok: true }); }
  if (path === "/api/register/google" && method === "POST") { const v = await verifyGoogleToken(body.id_token || ""); if (!v.ok) return json(res, 401, { error: v.error }); return json(res, 200, { google_verified: true, email: v.email }); }
  if (path === "/api/otp/request" && method === "POST") { const { install_uuid, nome_visualizzato, email_google } = body; if (!install_uuid || !nome_visualizzato || !email_google) return json(res, 400, { error: "Dati mancanti" }); const now = Date.now(); const recent = otpRequests.filter((r) => now - r.t < 3600000 && (r.email_google === email_google || r.install_uuid === install_uuid)); if (recent.length >= 3) return json(res, 429, { error: "Max 3 richieste/ora" }); const last = recent[recent.length - 1]; if (last && now - last.t < 60000) return json(res, 429, { error: "Attendi 60s" }); const code = genOTP(); const rid = randomUUID(); otpRequests.push({ request_id: rid, install_uuid, nome_visualizzato, email_google, otp_hash: hashOTP(code), scade_il: now + 600000, tentativi: 0, stato: "pending", t: now }); console.log(`[OTP] ${nome_visualizzato} <${email_google}> codice: ${code}`); return json(res, 200, { request_id: rid, message: "OTP inviato al webmaster" }); }
  if (path === "/api/otp/verify" && method === "POST") { const { request_id, code } = body; const e = otpRequests.find((r) => r.request_id === request_id); if (!e) return json(res, 404, { error: "Richiesta non trovata" }); if (e.stato !== "pending") return json(res, 409, { error: "Già usata/scaduta" }); if (Date.now() > e.scade_il) { e.stato = "scaduta"; return json(res, 410, { error: "OTP scaduto" }); } e.tentativi++; if (e.tentativi > 5) { e.stato = "bloccata"; return json(res, 429, { error: "Troppi tentativi" }); } if (hashOTP(code || "") !== e.otp_hash) return json(res, 401, { error: "Codice non valido" }); e.stato = "confermata"; const at = randomUUID(); if (!stats.install_uuids[e.install_uuid]) { stats.install_uuids[e.install_uuid] = { first_seen: Date.now(), last_seen: Date.now() }; stats.total_users++; } stats.install_uuids[e.install_uuid].last_seen = Date.now(); await saveJSON("stats", stats); e.email_google = null; return json(res, 200, { access_token: at, install_uuid: e.install_uuid }); }
  if (path.startsWith("/api/content/") && method === "GET") { const key = path.replace("/api/content/", ""); return json(res, 200, { key, valore: content[key] ?? null }); }
  if (path === "/api/error" && method === "POST") { errors.logs.push({ ...body, t: Date.now(), approved: false }); if (errors.logs.length > 200) errors.logs = errors.logs.slice(-200); await saveJSON("errors", errors); return json(res, 200, { ok: true }); }
  if (path === "/api/stats/heartbeat" && method === "POST") { const { install_uuid, modalita, passi } = body; if (!stats.install_uuids[install_uuid]) { stats.install_uuids[install_uuid] = { first_seen: Date.now(), last_seen: Date.now(), modalita: "standard", passi: 0 }; stats.total_users++; } const u = stats.install_uuids[install_uuid]; u.last_seen = Date.now(); if (modalita) u.modalita = modalita; if (passi) { stats.steps_aggregated += Math.max(0, passi - (u.passi || 0)); u.passi = passi; } await saveJSON("stats", stats); return json(res, 200, { ok: true }); }
  if (path.startsWith("/api/webmaster/")) { if (!getSession(getCookie(req, "session"))) return json(res, 401, { error: "Non autenticato" }); if (path === "/api/webmaster/stats" && method === "GET") { const now = Date.now(); const us = Object.values(stats.install_uuids); return json(res, 200, { total_users: stats.total_users, active_today: us.filter((u) => now - u.last_seen < 86400000).length, active_week: us.filter((u) => now - u.last_seen < 604800000).length, motoria_users: us.filter((u) => u.modalita === "motoria").length, steps_aggregated: stats.steps_aggregated }); } if (path === "/api/webmaster/otp" && method === "GET") return json(res, 200, { pending: otpRequests.filter((r) => r.stato === "pending" && Date.now() < r.scade_il).map((r) => ({ nome_visualizzato: r.nome_visualizzato, email_google: r.email_google, t: r.t, stato: r.stato })) }); if (path === "/api/webmaster/config" && method === "GET") return json(res, 200, config); if (path === "/api/webmaster/config" && method === "POST") { Object.assign(config, body); await saveJSON("config", config); return json(res, 200, { ok: true, config }); } if (path === "/api/webmaster/errors" && method === "GET") return json(res, 200, { logs: errors.logs.slice(-50) }); if (path === "/api/webmaster/content" && method === "POST") { Object.assign(content, body); await saveJSON("content", content); return json(res, 200, { ok: true }); } }
  json(res, 404, { error: "not found" });
}

server.listen(PORT, HOST, () => { console.log(`Contapassi backend + PWA su http://${HOST}:${PORT}`); console.log(`Setup: ${webmaster.setup_completed ? "completato" : "in attesa"} | GOOGLE_CLIENT_ID: ${GOOGLE_CLIENT_ID ? "sì" : "no"}`); });
