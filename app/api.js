/* Contapassi PWA — Client API helper (Fase 7) */
export async function apiGet(path) { try { const r = await fetch(path); const d = await r.json(); return r.ok ? { ok: true, ...d } : { ok: false, error: d.error }; } catch { return { ok: false, error: "Rete non disponibile" }; } }
export async function apiPost(path, body, h = {}) { try { const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json", ...h }, body: JSON.stringify(body) }); const d = await r.json(); return r.ok ? { ok: true, ...d } : { ok: false, error: d.error }; } catch { return { ok: false, error: "Rete non disponibile" }; } }
export async function getContent(key) { const r = await apiGet(`/api/content/${key}`); return r.ok ? r.valore : null; }
export async function getPublicConfig() { return apiGet("/api/config"); }
export async function getSetupStatus() { const r = await apiGet("/api/setup/status"); return r.ok ? r.setup_completed : null; }
export async function doSetup(token, data) { return apiPost("/api/setup", data, { "X-Setup-Token": token }); }
export async function login(password) { return apiPost("/api/login", { password }); }
export async function logout() { return apiPost("/api/logout", {}); }
export async function verifyGoogle(idToken) { return apiPost("/api/register/google", { id_token: idToken }); }
export async function requestOTP(uuid, nome, email) { return apiPost("/api/otp/request", { install_uuid: uuid, nome_visualizzato: nome, email_google: email }); }
export async function verifyOTP(rid, code) { return apiPost("/api/otp/verify", { request_id: rid, code }); }
export async function reportError(payload) { return apiPost("/api/error", payload); }
export async function heartbeat(uuid, modalita, passi) { return apiPost("/api/stats/heartbeat", { install_uuid: uuid, modalita, passi }); }
export async function wmStats() { return apiGet("/api/webmaster/stats"); }
export async function wmOTP() { return apiGet("/api/webmaster/otp"); }
export async function wmConfig() { return apiGet("/api/webmaster/config"); }
export async function wmErrors() { return apiGet("/api/webmaster/errors"); }
export async function wmUpdateConfig(cfg) { return apiPost("/api/webmaster/config", cfg); }
export async function wmUpdateContent(content) { return apiPost("/api/webmaster/content", content); }
