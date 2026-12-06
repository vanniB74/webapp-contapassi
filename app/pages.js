/* ============================================================================
   Contapassi PWA — Pagine (Fase 6)
   P1 Home, P2 Mappa, P3 Profilo, P4 Giornaliero+Benessere, P5 Certificati, P7 Alimenti, P9 Manuale
   ========================================================================== */
import { state, updateProfile, goals, stimaPassoCm, bmr, hydrationTarget, fabbisogno, bilancio, aerobiciMin, addWater, applySkin, applyAnimations, togglePreferito } from "./store.js";
import { ICONS, toast, avatarHTML, progress, ring, pageComingSoon } from "./ui.js";
import { startSensors, stopSensors, sensorSupport, requestMotionPermission, startManualStairs, stopManualStairs, manualStairsActive, calibraConPassi, calibraCon100m, calibraSensibilita, cadenzaSpm } from "./sensors.js";
import { trackData, lastFixData, gpsSupport as gpsAvailable } from "./gps.js";

const PAGES = {
  home: renderHome, mappa: renderMappa, profilo: renderProfilo, giornaliero: renderGiornaliero,
  benessere: renderBenessere, alimenti: renderAlimenti, certificati: renderCertificati,
  contatti: () => pageComingSoon("Contatti", "Fase 7", "Foto, nome, telefono, email e sito del webmaster.", "phone"),
  manuale: renderManuale,
  faq: () => pageComingSoon("Domande frequenti", "Fase 7", "Domande e risposte brevi.", "question"),
  webmaster: () => pageComingSoon("Pannello webmaster", "Fase 7", "Console riservata.", "settings"),
};

export async function renderPage(name) {
  const fn = PAGES[name] || PAGES.home;
  const result = fn();
  const html = (typeof result === "string") ? result : (await result);
  const main = document.getElementById("view");
  main.innerHTML = html; main.scrollTop = 0;
  bindPageEvents(name);
  document.querySelectorAll(".drawer__nav [data-page]").forEach((a) => a.setAttribute("aria-current", a.dataset.page === name ? "page" : "false"));
  document.getElementById("burgerBtn")?.addEventListener("click", () => { document.getElementById("drawer")?.classList.add("open"); document.getElementById("drawerScrim")?.classList.add("open"); });
}

function renderHome() {
  const p = state.profile || {}, g = goals(), live = state.live, week = state.week || [];
  const dow = ["dom","lun","mar","mer","gio","ven","sab"];
  const weekHTML = week.map((d, i) => { const idx = new Date(d.data + "T00:00:00").getDay(); const statoCls = d.stato === "raggiunto" ? "ok" : d.stato === "meta" ? "mid" : ""; const cls = `${statoCls} ${i === week.length-1 ? "today" : ""}`.trim(); return `<div class="day ${cls}"><span class="dow">${dow[idx]}</span><span class="dot"></span></div>`; }).join("");
  const b = bilancio();
  return `<section class="page" id="page-home">
    <div class="hero" role="region" aria-label="Intestazione home"><div class="hero__topbar"><span class="hero__logo ${p.animazioni_attive ? "anim" : "static"}" aria-hidden="true"></span><div class="hero__user"><span class="name" data-user-name>${p.nome || "Ospite"}</span>${avatarHTML(p)}</div><button id="burgerBtn" class="burger" aria-label="Apri menu">${ICONS.burger}</button></div>
      <div class="hero__inner"><p class="hero__saluto" id="saluto">Buongiorno</p><h1 class="hero__title">Pronto a contare i tuoi passi veri?</h1>
        <div class="live-counters" aria-live="polite"><div class="cell"><span class="lbl">Passi</span><span class="val" data-live-passi>${live.passi.toLocaleString("it-IT")}</span></div><div class="cell"><span class="lbl">Distanza</span><span class="val" data-live-distanza>${(live.distanza_m/1000).toFixed(2)} <small>km</small></span></div><div class="cell"><span class="lbl">Scalini</span><span class="val" data-live-scalini>${live.scalini}</span></div><div class="cell"><span class="lbl">Calorie</span><span class="val" data-live-kcal>${Math.round(live.kcal)} <small>kcal</small></span></div><div class="stato" data-sensor-state><span class="stato-dot still"></span> Fermo</div></div>
        <button id="btnStart" class="btn btn--primary btn--lg btn--block">${ICONS.play} Buongiorno, inizia</button><button id="btnStairs" class="btn btn--ghost btn--block">${ICONS.stairs} Sto facendo le scale</button></div></div>
    <div class="card mt-3"><h3 class="card__title">${ICONS.bolt} Obiettivo di oggi</h3>${ring(live.passi, g.passi, "passi")}<div class="stat-row mt-2"><span class="k">Acqua</span><span class="v" data-live-acqua>${Math.round(live.acqua_ml)} <small>/ ${hydrationTarget()} ml</small></span></div>${progress(live.acqua_ml, hydrationTarget(), "acciaio")}<button id="btnWater" class="btn btn--ghost btn--block mt-2">${ICONS.water} +1 bicchiere</button></div>
    <div class="card mt-3"><h3 class="card__title">${ICONS.calendar} Ultimi 7 giorni</h3><div class="week-strip">${weekHTML}</div><p class="text-muted mt-2" style="font-size:var(--fs-xs)">Storico reale da S3.</p></div>
    <div class="card mt-3"><h3 class="card__title">${ICONS.bolt} Calorie e bilancio</h3><div class="stat-row"><span class="k">Minuti aerobici</span><span class="v">${aerobiciMin()} <small>min</small></span></div>${b.fabbisogno == null ? `<p class="text-muted" style="font-size:var(--fs-xs)">Inserisci dati in Profilo per il fabbisogno.</p>` : `<div class="stat-row"><span class="k">Fabbisogno</span><span class="v">${b.fabbisogno} <small>kcal</small></span></div><div class="stat-row"><span class="k">Target (deficit ${b.deficit})</span><span class="v">${b.target} <small>kcal</small></span></div>${progress(b.consumate, b.fabbisogno, "arancione")}`}</div>
    <div class="hint-box mt-3"><strong>Fase 6 attiva</strong>: Benessere (acqua + guida), Alimenti (ricerca Open Food Facts), Certificati (bronzo/argento/oro). Tutte le pagine tranne Contatti/FAQ/Webmaster (Fase 7) sono reali.</div>
  </section>`;
}

/* P2: MAPPA */
let leafletReady = false, leafletMap = null, trackLayer = null, vehicleLayer = null, posMarker = null, accCircle = null;
function loadLeaflet() { if (leafletReady || window.L) { leafletReady = true; return Promise.resolve(true); } return new Promise((resolve) => { const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(css); const s = document.createElement("script"); s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"; s.onload = () => { leafletReady = true; resolve(true); }; s.onerror = () => resolve(false); document.head.appendChild(s); }); }
function renderMappa() { const fix = lastFixData(), gpsOk = gpsAvailable(); return `<section class="page" id="page-mappa"><header class="app-topbar"><h1 class="app-topbar__title">Percorso e mappa</h1><button id="burgerBtn" class="burger" aria-label="Apri menu">${ICONS.burger}</button></header><div class="card mt-3" style="padding:0;overflow:hidden"><div id="leafletMap" style="height:60vh;min-height:320px;background:var(--bg-riquadro-2)"></div></div><div class="card mt-3"><h3 class="card__title">${ICONS.map} Tracciato live</h3><div class="stat-row"><span class="k">GPS</span><span class="v" style="font-size:var(--fs-sm)">${gpsOk ? (state.gpsActive ? "Attivo" : "Non avviato") : "Non disponibile"}</span></div><div class="stat-row"><span class="k">Velocità</span><span class="v" style="font-size:var(--fs-sm)">${fix && fix.speed_kmh != null ? fix.speed_kmh.toFixed(1)+" km/h" : "—"}</span></div><hr class="sep"><p style="font-size:var(--fs-sm)">Verde = a piedi, grigio = veicolo.</p></div></section>`; }
function bindMappa() { loadLeaflet().then((ok) => { const el = document.getElementById("leafletMap"); if (!el) return; if (!ok) { el.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:var(--muted)">Offline.</div>'; return; } leafletMap = L.map(el).setView([41.9, 12.5], 6); L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap", maxZoom: 19 }).addTo(leafletMap); setTimeout(() => leafletMap.invalidateSize(), 200); drawTrack(); }); }
function drawTrack() { if (!leafletMap || !window.L) return; [trackLayer, vehicleLayer, posMarker, accCircle].forEach((l) => { if (l) leafletMap.removeLayer(l); }); trackLayer = vehicleLayer = posMarker = accCircle = null; const pts = trackData(); if (pts.length === 0) return; const walkSegs = [], vehSegs = []; let cur = [], curState = pts[0].stato; for (const p of pts) { if (p.stato !== curState) { if (cur.length) (curState === "vehicle" ? vehSegs : walkSegs).push(cur); cur = []; curState = p.stato; } cur.push([p.lat, p.lng]); } if (cur.length) (curState === "vehicle" ? vehSegs : walkSegs).push(cur); for (const seg of walkSegs) if (seg.length >= 2) trackLayer = L.polyline(seg, { color: "#4CAF7D", weight: 4 }).addTo(leafletMap); for (const seg of vehSegs) if (seg.length >= 2) vehicleLayer = L.polyline(seg, { color: "#6B7785", weight: 4, dashArray: "8,8" }).addTo(leafletMap); const last = pts[pts.length - 1]; posMarker = L.circleMarker([last.lat, last.lng], { radius: 7, color: "#DCC89A", fillColor: "#DCC89A", fillOpacity: 1 }).addTo(leafletMap); leafletMap.setView([last.lat, last.lng], 16); }

/* P4: GIORNALIERO (Fase 5) */
async function renderGiornaliero() {
  const db = await import("./db.js"); const today = await db.getDailyLedger(db.todayKey());
  const mapImg = today?.mappa_snapshot_ref ? await db.getDailyMap(today.mappa_snapshot_ref) : null;
  const luoghi = today?.luoghi || [];
  return `<section class="page" id="page-giornaliero"><header class="app-topbar"><h1 class="app-topbar__title">Giornaliero e record</h1><button id="burgerBtn" class="burger">${ICONS.burger}</button></header>
    <div class="card mt-3"><h3 class="card__title">${ICONS.calendar} Giornata</h3>${today ? `<div class="stat-row"><span class="k">Passi</span><span class="v">${today.passi_totali?.toLocaleString("it-IT") ?? 0}</span></div><div class="stat-row"><span class="k">Distanza</span><span class="v">${((today.distanza_piedi_m ?? 0)/1000).toFixed(2)} km</span></div><div class="stat-row"><span class="k">Scalini</span><span class="v">${today.scalini_totali ?? 0}</span></div><div class="stat-row"><span class="k">Calorie</span><span class="v">${Math.round(today.kcal_attive ?? 0)}</span></div><div class="stat-row"><span class="k">Obiettivo</span><span class="v">${today.stato_obiettivo === "raggiunto" ? "Raggiunto" : "Non raggiunto"}</span></div>` : `<p class="text-muted">Nessuna sessione consolidata oggi.</p>`}</div>
    <div class="card mt-3"><h3 class="card__title">${ICONS.map} Mappa</h3>${mapImg ? `<img src="${mapImg}" style="width:100%;border-radius:var(--radius)">` : `<p class="text-muted">Nessun percorso.</p>`}</div></section>`;
}

/* P4: BENESSERE (Fase 6) */
function renderBenessere() {
  const p = state.profile || {}; const target = hydrationTarget(p); const acqua = Math.round(state.live.acqua_ml);
  const pct = Math.min(100, Math.round((acqua / target) * 100));
  return `<section class="page" id="page-benessere"><header class="app-topbar"><h1 class="app-topbar__title">Benessere</h1><button id="burgerBtn" class="burger">${ICONS.burger}</button></header>
    <div class="card mt-3"><h3 class="card__title">${ICONS.water} Acqua di oggi</h3><div class="ring" style="--p:${pct}"><div class="ring__inner"><div class="big">${Math.floor(acqua/200)}</div><div class="sm">bicchieri (${acqua} ml)</div></div></div><div class="row mt-3" style="justify-content:center"><button id="btnAddGlass" class="btn btn--primary">+200 ml</button><button id="btnRemGlass" class="btn btn--ghost">−200 ml</button></div>${progress(acqua, target, "acciaio")}<p class="text-muted" style="font-size:var(--fs-xs)">Obiettivo: ~${target} ml (~35 ml/kg).</p></div>
    <div class="card mt-3"><h3 class="card__title">${ICONS.heart} Idratazione</h3><p style="font-size:var(--fs-sm)">Bevi a piccoli sorsi durante la giornata. Aumenta l'acqua nei giorni di attività intensa.</p></div>
    <div class="card mt-3"><h3 class="card__title">${ICONS.food} Guida alimentare</h3><p style="font-size:var(--fs-sm)">Dopo camminate lunghe: reintegra con carboidrati e proteine. Equilibrio tra cereali, legumi, verdure e frutta.</p><div class="hint-box">Informazioni indicative, non sono un piano alimentare.</div></div></section>`;
}
function bindBenessere() {
  document.getElementById("btnAddGlass")?.addEventListener("click", async () => { await addWater(200); toast("+200 ml"); location.reload(); });
  document.getElementById("btnRemGlass")?.addEventListener("click", async () => { await addWater(-200); toast("−200 ml"); location.reload(); });
}

/* P7: ALIMENTI (Fase 6) — Open Food Facts */
async function renderAlimenti() {
  const preferiti = state.profile?.preferiti_alimenti || [];
  return `<section class="page" id="page-alimenti"><header class="app-topbar"><h1 class="app-topbar__title">Alimenti</h1><button id="burgerBtn" class="burger">${ICONS.burger}</button></header>
    <div class="card mt-3"><div class="field"><label for="foodSearch">Cerca</label><input id="foodSearch" type="search" placeholder="es. pasta, yogurt"></div><button id="btnFoodSearch" class="btn btn--primary btn--block">Cerca su Open Food Facts</button><div id="foodResults" class="mt-3"></div></div>
    <div class="card mt-3"><h3 class="card__title">${ICONS.heart} Preferiti (${preferiti.length})</h3>${preferiti.length === 0 ? `<p class="text-muted" style="font-size:var(--fs-sm)">Nessun preferito.</p>` : preferiti.map((id) => `<div class="stat-row"><span class="k">${id}</span></div>`).join("")}</div>
    <div class="card mt-3"><h3 class="card__title">${ICONS.info} Fonte</h3><p style="font-size:var(--fs-sm)">Open Food Facts (ODbL). © Open Food Facts contributors. Valori per 100 g.</p><p class="text-muted" style="font-size:var(--fs-xs)">CREA non integrato in questa versione. Informazioni indicative, non sono un piano alimentare.</p></div></section>`;
}
async function bindAlimenti() {
  const doSearch = async () => {
    const q = document.getElementById("foodSearch")?.value?.trim(); const results = document.getElementById("foodResults");
    if (!q || !results) return;
    results.innerHTML = `<p class="text-muted">Ricerca…</p>`;
    try {
      const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=15&fields=product_name,code,nutriments,brands`;
      const res = await fetch(url); const data = await res.json();
      const products = (data.products || []).filter((p) => p.product_name);
      if (products.length === 0) { results.innerHTML = `<p class="text-muted">Nessun risultato.</p>`; return; }
      results.innerHTML = products.map(foodCard).join("");
      results.querySelectorAll("[data-save]").forEach((el) => el.addEventListener("click", async (ev) => { ev.stopPropagation(); const f = JSON.parse(el.dataset.save); await togglePreferito(f.product_name); toast(f.product_name + " ★"); }));
    } catch (e) { results.innerHTML = `<p class="text-arancione">Offline: connettiti a internet.</p>`; }
  };
  document.getElementById("btnFoodSearch")?.addEventListener("click", doSearch);
  document.getElementById("foodSearch")?.addEventListener("keydown", (e) => { if (e.key === "Enter") doSearch(); });
}
function foodCard(p) {
  const n = p.nutriments || {};
  const kcal = n["energy-kcal_100g"] ? Math.round(n["energy-kcal_100g"]) : null;
  const carbs = n.carbohydrates_100g != null ? Math.round(n.carbohydrates_100g * 10) / 10 : null;
  const prot = n.proteins_100g != null ? Math.round(n.proteins_100g * 10) / 10 : null;
  const fav = (state.profile?.preferiti_alimenti || []).includes(p.product_name);
  return `<div class="card mt-2" style="cursor:pointer"><div class="row between"><strong>${esc(p.product_name)}</strong><button class="btn btn--ghost" data-save='${esc(JSON.stringify({product_name: p.product_name}))}' style="padding:4px 8px;min-height:auto">${fav ? "★" : "☆"}</button></div><p class="text-muted" style="font-size:var(--fs-xs)">${esc(p.brands || "—")}</p><div class="grid-2 mt-2">${kcal != null ? `<div><span class="text-muted" style="font-size:var(--fs-xs)">kcal/100g</span><div class="v" style="font-size:var(--fs-base)">${kcal}</div>${progress(Math.min(kcal,500),500,"arancione")}</div>` : ""}${carbs != null ? `<div><span class="text-muted" style="font-size:var(--fs-xs)">Carbo</span><div class="v" style="font-size:var(--fs-base)">${carbs}g</div>${progress(Math.min(carbs,75),75,"acciaio")}</div>` : ""}${prot != null ? `<div><span class="text-muted" style="font-size:var(--fs-xs)">Prot</span><div class="v" style="font-size:var(--fs-base)">${prot}g</div>${progress(Math.min(prot,30),30,"verde")}</div>` : ""}</div></div>`;
}
function esc(s) { return String(s||"").replace(/'/g, "&#39;").replace(/</g, "&lt;"); }

/* P5: CERTIFICATI (Fase 6) */
async function renderCertificati() {
  const db = await import("./db.js");
  const oggi = new Date(); const settimane = [];
  for (let w = 0; w < 12; w++) {
    const fine = new Date(oggi); fine.setDate(oggi.getDate() - w * 7); const inizio = new Date(fine); inizio.setDate(fine.getDate() - 6);
    const fromKey = db.todayKey(inizio), toKey = db.todayKey(fine);
    let records = []; try { records = await db.getDailyRange(fromKey, toKey); } catch (e) {}
    const passiSett = records.reduce((s, r) => s + (r.passi_totali || 0), 0);
    const giorniRagg = records.filter((r) => r.stato_obiettivo === "raggiunto").length;
    settimane.push({ inizio: fromKey, fine: toKey, passi: passiSett, raggiunto: giorniRagg >= 4, giorni: giorniRagg });
  }
  let consecutive = 0; for (const s of settimane) { if (s.raggiunto) consecutive++; else break; }
  const livello = consecutive >= 8 ? "oro" : consecutive >= 4 ? "argento" : consecutive >= 1 ? "bronzo" : null;
  const isDemo = state.profile?.is_demo || false;
  return `<section class="page" id="page-certificati"><header class="app-topbar"><h1 class="app-topbar__title">Certificati</h1><button id="burgerBtn" class="burger">${ICONS.burger}</button></header>
    <div class="card mt-3"><h3 class="card__title">${ICONS.award} Attestato</h3>${isDemo ? `<p class="text-muted">Non emesso in modalità demo.</p>` : livello ? `<p>Settimane consecutive: <strong>${consecutive}</strong></p><p style="font-size:var(--fs-lg)">Livello: <strong style="color:${livello === "oro" ? "#FFD400" : livello === "argento" ? "#C0C0C0" : "#CD7F32"}">${livello.toUpperCase()}</strong></p><button id="btnGenCert" class="btn btn--primary btn--block mt-2">Genera PNG</button><div id="certOutput" class="mt-3"></div>` : `<p class="text-muted">Nessun attestato. Raggiungi l'obiettivo per ≥4 giorni/settimana. Consecutive: ${consecutive}</p>`}</div>
    <div class="card mt-3"><h3 class="card__title">${ICONS.calendar} Storico</h3>${settimane.slice(0,6).map((s) => `<div class="stat-row"><span class="k">${s.inizio} → ${s.fine}</span><span class="v" style="font-size:var(--fs-sm)">${s.passi.toLocaleString("it-IT")} passi · ${s.giorni} raggiunti ${s.raggiunto ? "✓" : ""}</span></div>`).join("")}</div>
    <div class="hint-box mt-3">Non è un documento ufficiale. Bronzo (1-3 sett.), argento (4-7), oro (8+).</div></section>`;
}
function bindCertificati() {
  document.getElementById("btnGenCert")?.addEventListener("click", () => {
    const c = generateCertificate(); const out = document.getElementById("certOutput");
    if (c && out) { const img = document.createElement("img"); img.src = c.toDataURL("image/png"); img.style.cssText = "width:100%;border-radius:var(--radius);border:1px solid var(--oro-tenue)"; out.innerHTML = ""; out.appendChild(img); const a = document.createElement("a"); a.href = img.src; a.download = "attestato-contapassi.png"; a.className = "btn btn--ghost btn--block mt-2"; a.textContent = "Scarica PNG"; out.appendChild(a); toast("Attestato generato"); }
  });
}
function generateCertificate() {
  const W = 800, H = 560; const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#0B1628"; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#C7B286"; ctx.lineWidth = 4; ctx.strokeRect(20, 20, W-40, H-40);
  ctx.fillStyle = "#DCC89A"; ctx.font = "bold 36px Georgia"; ctx.textAlign = "center"; ctx.fillText("Attestato di attività", W/2, 100);
  ctx.fillStyle = "#F5F6F8"; ctx.font = "20px sans-serif"; ctx.fillText(state.profile?.nome || "—", W/2, 160);
  ctx.fillStyle = "#C9D2DD"; ctx.font = "16px sans-serif"; ctx.fillText("ha raggiunto l'obiettivo settimanale", W/2, 200);
  ctx.fillText(new Date().toLocaleDateString("it-IT"), W/2, 240);
  ctx.fillStyle = "#FFD400"; ctx.font = "bold 48px Georgia"; ctx.fillText("★ ORO ★", W/2, 320);
  ctx.fillStyle = "#7E8DA0"; ctx.font = "14px sans-serif"; ctx.fillText("Contapassi — non è un documento ufficiale", W/2, H-40);
  ctx.fillText("Copyright 2026 Giovanni Burdi", W/2, H-20);
  return c;
}

function renderProfilo() {
  const p = state.profile || {}, g = goals(), bmrVal = bmr(p), supp = sensorSupport(), stima = stimaPassoCm(p.altezza_cm, p.sesso, p.eta);
  const avatarOpts = ["avatar-1","avatar-2","avatar-3","avatar-4","avatar-5"].map((n) => `<button class="avatar-opt" data-avatar="${n}" aria-pressed="${p.avatar_tipo==="avatar"&&p.avatar_ref===n}"><img src="assets/img/avatars/${n}.png" alt="${n}"></button>`).join("");
  const skins = [{id:"base",nm:"Base",bg:"linear-gradient(135deg,#0B1628,#02091A)"},{id:"chiara",nm:"Chiara",bg:"linear-gradient(135deg,#F4F6F9,#E7ECF2)"},{id:"contrasto",nm:"Contrasto alto",bg:"#000000"},{id:"oro",nm:"Oro",bg:"linear-gradient(135deg,#1A1306,#2A1F0C)"},{id:"arancione",nm:"Arancione",bg:"linear-gradient(135deg,#1B0F06,#2C180A)"},{id:"personalizzata",nm:"Personalizzata",bg:"repeating-linear-gradient(45deg,#0B1628,#0B1628 10px,#122236 10px,#122236 20px)"}];
  const skinHTML = skins.map((s) => `<button class="skin-opt" data-skin="${s.id}" aria-pressed="${p.skin_id===s.id}"><div class="sw" style="background:${s.bg}"></div><div class="nm">${s.nm}</div></button>`).join("");
  return `<section class="page" id="page-profilo"><header class="app-topbar"><h1 class="app-topbar__title">Profilo</h1><button id="burgerBtn" class="burger">${ICONS.burger}</button></header><form id="profileForm" class="mt-3"><div class="card"><h3 class="card__title">${ICONS.user} Dati biometrici</h3><div class="field"><label>Nome</label><input id="f-nome" name="nome" type="text" required value="${esc(p.nome)}"></div><div class="field-row"><div class="field"><label>Età</label><input id="f-eta" name="eta" type="number" value="${p.eta ?? ""}"></div><div class="field"><label>Sesso</label><select id="f-sesso" name="sesso"><option value="">—</option><option value="donna" ${p.sesso=="donna"?"selected":""}>Donna</option><option value="uomo" ${p.sesso==="uomo"?"selected":""}>Uomo</option></select></div></div><div class="field-row"><div class="field"><label>Altezza (cm)</label><input id="f-alt" name="altezza_cm" type="number" value="${p.altezza_cm ?? ""}"></div><div class="field"><label>Peso (kg)</label><input id="f-peso" name="peso_kg" type="number" step="0.1" value="${p.peso_kg ?? ""}"></div></div><div class="field"><label>Modalità</label><div class="seg"><button type="button" data-modalita="standard" aria-pressed="${p.modalita==="standard"}">Standard</button><button type="button" data-modalita="motoria" aria-pressed="${p.modalita==="motoria"}">Motoria</button></div></div></div><div class="card"><h3 class="card__title">${ICONS.bolt} Calibrazione</h3><div class="field-row"><div class="field"><label>Passo (cm)</label><input id="f-passo" name="passo_cm" type="number" value="${p.passo_cm ?? stima ?? 70}"></div><div class="field"><label>Sensibilità</label><input id="f-sens" name="sensibilita_acc" type="number" step="0.1" value="${p.sensibilita_acc ?? 1.2}"></div></div></div><div class="card"><h3 class="card__title">${ICONS.bolt} Calibrazione guidata</h3><div class="field-row"><div class="field"><label>Passi contati</label><input id="cal-passi" type="number" placeholder="20"></div><div class="field"><label>Metri</label><input id="cal-metri" type="number" step="0.1" placeholder="15"></div></div><button type="button" id="btnCalPassi" class="btn btn--primary btn--block">Calibra</button><hr class="sep"><div class="field"><label>Passi su 100m</label><input id="cal-100m" type="number" placeholder="135"></div><button type="button" id="btnCal100m" class="btn btn--ghost btn--block">Calibra 100m</button></div><div class="card"><h3 class="card__title">${ICONS.award} Obiettivi</h3><div class="field-row"><div class="field"><label>Passi</label><input id="f-ob-passi" name="ob-passi" type="number" value="${p.obiettivi?.passi ?? 8000}"></div><div class="field"><label>Calorie</label><input id="f-ob-kcal" name="ob-kcal" type="number" value="${p.obiettivi?.kcal ?? 400}"></div></div></div><div class="card"><h3 class="card__title">${ICONS.user} Avatar</h3><div class="avatar-grid">${avatarOpts}<button class="avatar-opt initials" data-avatar="initials" aria-pressed="${p.avatar_tipo==="initials"}">Iniziali</button></div></div><div class="card"><h3 class="card__title">${ICONS.bolt} Skin</h3><div class="skin-grid">${skinHTML}</div></div><div class="card"><h3 class="card__title">${ICONS.info} Sensori</h3><div class="stat-row"><span class="k">Accelerometro</span><span class="v text-${supp.motion?"oro":"arancione"}" style="font-size:var(--fs-sm)">${supp.motion?"Sì":"No"}</span></div><div class="stat-row"><span class="k">GPS</span><span class="v text-${supp.geolocation?"oro":"arancione"}" style="font-size:var(--fs-sm)">${supp.geolocation?"Sì":"No"}</span></div><div class="stat-row"><span class="k">Barometro</span><span class="v text-${supp.barometer?"oro":"arancione"}" style="font-size:var(--fs-sm)">${supp.barometer?"Sì":"No"}</span></div></div><button type="submit" class="btn btn--primary btn--lg btn--block mt-3">Salva</button></form></section>`;
}

function renderManuale() { return `<section class="page" id="page-manuale"><header class="app-topbar"><h1 class="app-topbar__title">Manuale</h1><button id="burgerBtn" class="burger">${ICONS.burger}</button></header><article class="card mt-3"><h2>Come conta i passi</h2><p>Accelerometro: peak detection, validazione ≥4 passi. Fermo = 0.</p><h2 class="mt-3">Stati</h2><ul><li>Fermo, A piedi, Scale, In veicolo (25 km/h), In pausa.</li></ul><h2 class="mt-3">Pagine</h2><p>Giornaliero (S3), Benessere (acqua), Alimenti (Open Food Facts), Certificati (bronzo/argento/oro).</p></article></section>`; }

function bindPageEvents(name) {
  if (name === "home") bindHome(); else if (name === "profilo") bindProfilo(); else if (name === "mappa") bindMappa();
  else if (name === "benessere") bindBenessere(); else if (name === "alimenti") bindAlimenti(); else if (name === "certificati") bindCertificati();
}

function bindHome() {
  const saluto = document.getElementById("saluto"); if (saluto) { const h = new Date().getHours(); saluto.textContent = h < 12 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera"; }
  document.getElementById("btnWater")?.addEventListener("click", async () => { await addWater(200); toast("+200 ml"); });
  document.getElementById("btnStart")?.addEventListener("click", async () => {
    const ok = await requestMotionPermission(); if (!ok) { toast("Permesso negato"); return; }
    if (state.sessionActive) { stopSensors(); toast(`Ferma. Passi: ${state.live.passi}`); document.getElementById("btnStart").innerHTML = `${ICONS.play} Buongiorno, inizia`; }
    else { const s = await startSensors(); if (!s) { toast("Sensori non avviabili"); return; } toast("Avviata"); document.getElementById("btnStart").innerHTML = `${ICONS.stop} Ferma`; }
  });
  const btnStairs = document.getElementById("btnStairs");
  btnStairs?.addEventListener("click", () => {
    if (!state.sessionActive) { toast("Avvia prima"); return; }
    if (manualStairsActive()) { stopManualStairs(); btnStairs.innerHTML = `${ICONS.stairs} Sto facendo le scale`; btnStairs.classList.remove("btn--accent"); btnStairs.classList.add("btn--ghost"); }
    else { startManualStairs(300000); btnStairs.innerHTML = `${ICONS.stairs} Finisci scale`; btnStairs.classList.remove("btn--ghost"); btnStairs.classList.add("btn--accent"); }
  });
}

function bindProfilo() {
  const form = document.getElementById("profileForm");
  document.querySelectorAll("[data-modalita]").forEach((b) => b.addEventListener("click", () => { document.querySelectorAll("[data-modalita]").forEach((x) => x.setAttribute("aria-pressed", "false")); b.setAttribute("aria-pressed", "true"); }));
  document.querySelectorAll("[data-avatar]").forEach((b) => b.addEventListener("click", () => { document.querySelectorAll("[data-avatar]").forEach((x) => x.setAttribute("aria-pressed", "false")); b.setAttribute("aria-pressed", "true"); }));
  document.querySelectorAll("[data-skin]").forEach((b) => b.addEventListener("click", () => { document.querySelectorAll("[data-skin]").forEach((x) => x.setAttribute("aria-pressed", "false")); b.setAttribute("aria-pressed", "true"); const id = b.dataset.skin; applySkin(id, state.profile.skin_custom_ref); }));
  document.getElementById("btnCalPassi")?.addEventListener("click", async () => { const passi = parseInt(document.getElementById("cal-passi").value, 10); const metri = parseFloat(document.getElementById("cal-metri").value); if (!passi || !metri) { toast("Inserisci passi e metri"); return; } const pr = await calibraConPassi(passi, metri); toast(`Passo = ${pr.passo_cm} cm`); document.getElementById("f-passo").value = pr.passo_cm; });
  document.getElementById("btnCal100m")?.addEventListener("click", async () => { const passi = parseInt(document.getElementById("cal-100m").value, 10); if (!passi) { toast("Inserisci i passi"); return; } const pr = await calibraCon100m(passi); toast(`Passo = ${pr.passo_cm} cm`); document.getElementById("f-passo").value = pr.passo_cm; });
  form?.addEventListener("submit", async (ev) => {
    ev.preventDefault(); const fd = new FormData(form); const nome = (fd.get("nome") || "").toString().trim(); if (!nome) { toast("Inserisci un nome"); return; }
    const modalita = document.querySelector("[data-modalita][aria-pressed='true']")?.dataset.modalita || "standard";
    const avatarBtn = document.querySelector("[data-avatar][aria-pressed='true']");
    const avatar_tipo = avatarBtn?.dataset.avatar === "initials" ? "initials" : avatarBtn ? "avatar" : state.profile.avatar_tipo;
    const avatar_ref = avatar_tipo === "avatar" ? avatarBtn.dataset.avatar : state.profile.avatar_ref;
    const skin_id = document.querySelector("[data-skin][aria-pressed='true']")?.dataset.skin || state.profile.skin_id;
    await updateProfile({ nome, eta: numOr(fd.get("eta")), sesso: fd.get("sesso") || "", altezza_cm: numOr(fd.get("altezza_cm")), peso_kg: numOr(fd.get("peso_kg")), modalita, passo_cm: numOr(fd.get("passo_cm")), sensibilita_acc: numOr(fd.get("sensibilita_acc")), obiettivi: { passi: numOr(fd.get("ob-passi")) || 8000, kcal: numOr(fd.get("ob-kcal")) || 400, acqua_ml: 2000 }, avatar_tipo, avatar_ref, skin_id, skin_custom_ref: state.profile.skin_custom_ref, animazioni_attive: true });
    applySkin(skin_id, state.profile.skin_custom_ref); toast("Profilo salvato");
  });
}

function numOr(v) { const n = parseFloat(v); return isNaN(n) ? null : n; }
