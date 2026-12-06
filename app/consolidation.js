/* ============================================================================
   Contapassi PWA — Consolidamento e Snapshot Giornaliero (Fase 5)
   ========================================================================== */
import { state } from "./store.js";
import { todayKey, getDailyLedger, saveDailyLedger, saveDailyMap, getStreamBySession, clearStream } from "./db.js";
import { trackData, distanceM } from "./gps.js";

export async function consolidateDay(sessionId, liveTotals, profile) {
  const data = todayKey();
  const existing = (await getDailyLedger(data)) || {
    data, passi_totali: 0, distanza_piedi_m: 0, distanza_veicolo_m: 0, scalini_totali: 0,
    kcal_attive: 0, bmr_giornaliero: null, minuti_aerobici: 0, acqua_ml: 0,
    stato_obiettivo: "non_raggiunto", sensor_verified: true, sessioni_consolidate: [],
    tracciato: [], luoghi: [], mappa_snapshot_ref: null, mappa_retry: false, is_demo: false,
  };
  if (existing.sessioni_consolidate.includes(sessionId)) return existing;
  const sessionPassi = liveTotals?.passi ?? 0;
  const sessionScalini = liveTotals?.scalini ?? 0;
  const sessionDistanza = liveTotals?.distanza_m ?? 0;
  const sessionKcal = liveTotals?.kcal ?? 0;
  const sessionAttivoS = liveTotals?.attivo_s ?? 0;
  const samples = await getStreamBySession(sessionId);
  const sessionTrack = samples.filter((s) => s.lat != null && s.lng != null).map((s) => ({ lat: s.lat, lng: s.lng, stato: s.stato, ts: s.timestamp }));
  const next = {
    ...existing,
    passi_totali: existing.passi_totali + sessionPassi,
    scalini_totali: existing.scalini_totali + sessionScalini,
    distanza_piedi_m: Math.round(existing.distanza_piedi_m + sessionDistanza),
    kcal_attive: Math.round(existing.kcal_attive + sessionKcal),
    minuti_aerobici: existing.minuti_aerobici + Math.floor(sessionAttivoS / 60),
    acqua_ml: state.live.acqua_ml || existing.acqua_ml,
    bmr_giornaliero: profile ? Math.round(10 * (profile.peso_kg||0) + 6.25 * (profile.altezza_cm||0) - 5 * (profile.eta||0) + (profile.sesso === "donna" ? -161 : profile.sesso === "uomo" ? 5 : 0)) : existing.bmr_giornaliero,
    sessioni_consolidate: [...existing.sessioni_consolidate, sessionId],
    tracciato: [...(existing.tracciato || []), ...sessionTrack],
    is_demo: false,
  };
  const goals = profile?.obiettivi || { passi: 8000 };
  if (next.passi_totali >= goals.passi) next.stato_obiettivo = "raggiunto";
  else if (next.passi_totali >= goals.passi * 0.5) next.stato_obiettivo = "meta";
  next.luoghi = computePlaces(sessionTrack);
  try {
    const dataURL = generateSnapshot(next.tracciato);
    if (dataURL) { await saveDailyMap(data, dataURL); next.mappa_snapshot_ref = data; next.mappa_retry = false; }
  } catch (e) { next.mappa_snapshot_ref = null; next.mappa_retry = true; }
  await saveDailyLedger(next);
  await clearStream(sessionId);
  return next;
}

export function generateSnapshot(trackPoints) {
  if (!trackPoints || trackPoints.length < 2) return null;
  const W = 800, H = 600;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0B1628"; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(199,178,134,0.10)"; ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  const lats = trackPoints.map((p) => p.lat), lngs = trackPoints.map((p) => p.lng);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  const padLat = (maxLat - minLat) * 0.1 || 0.001, padLng = (maxLng - minLng) * 0.1 || 0.001;
  const latRange = (maxLat - minLat) + 2 * padLat || 0.01, lngRange = (maxLng - minLng) + 2 * padLng || 0.01;
  const project = (lat, lng) => ({ x: ((lng - minLng + padLng) / lngRange) * (W - 80) + 40, y: H - (((lat - minLat + padLat) / latRange) * (H - 80) + 40) });
  const pts = trackPoints.map((p) => ({ ...project(p.lat, p.lng), stato: p.stato }));
  let cur = [], curState = pts[0].stato; const segs = [];
  for (const p of pts) { if (p.stato !== curState) { if (cur.length) segs.push({ stato: curState, pts: cur }); cur = []; curState = p.stato; } cur.push(p); }
  if (cur.length) segs.push({ stato: curState, pts: cur });
  for (const seg of segs) {
    if (seg.pts.length < 2) continue;
    ctx.beginPath();
    if (seg.stato === "vehicle") { ctx.strokeStyle = "#6B7785"; ctx.lineWidth = 3; ctx.setLineDash([10, 6]); }
    else { ctx.strokeStyle = "#4CAF7D"; ctx.lineWidth = 4; ctx.setLineDash([]); }
    ctx.moveTo(seg.pts[0].x, seg.pts[0].y);
    for (let i = 1; i < seg.pts.length; i++) ctx.lineTo(seg.pts[i].x, seg.pts[i].y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = "#4CAF7D"; ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#DCC89A"; ctx.beginPath(); ctx.arc(pts[pts.length-1].x, pts[pts.length-1].y, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#7E8DA0"; ctx.font = "12px sans-serif";
  ctx.fillText("Contapassi — mappa del giorno", 20, H - 15);
  return canvas.toDataURL("image/png");
}

function computePlaces(trackPoints) {
  if (!trackPoints || trackPoints.length < 2) return [];
  const RAGGIO = 50; const clusters = [];
  for (const p of trackPoints) {
    let added = false;
    for (const c of clusters) { if (distanceM(c.center, p) <= RAGGIO) { c.points.push(p); added = true; break; } }
    if (!added) clusters.push({ center: { lat: p.lat, lng: p.lng }, points: [p] });
  }
  return clusters.filter((c) => c.points.length >= 6).map((c) => ({ nome: "", lat: c.center.lat, lng: c.center.lng, tipo: "visitato", distanza_min_m: 0, anonimo: true }));
}
