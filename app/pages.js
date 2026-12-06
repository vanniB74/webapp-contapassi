/* ============================================================================
   Contapassi PWA — Pagine (Fase 4)
   P1 Home (con bilancio calorie + aerobici), P2 Mappa, P3 Profilo, P9 Manuale
   ========================================================================== */
import { state, updateProfile, goals, stimaPassoCm, bmr, hydrationTarget, fabbisogno, bilancio, aerobiciMin, addWater, applySkin, applyAnimations, togglePreferito } from "./store.js";
import { ICONS, toast, avatarHTML, progress, ring, pageComingSoon } from "./ui.js";
import { startSensors, stopSensors, sensorSupport, requestMotionPermission, startManualStairs, stopManualStairs, manualStairsActive, calibraConPassi, calibraCon100m, calibraSensibilita, cadenzaSpm } from "./sensors.js";
import { trackData, lastFixData, gpsSupport as gpsAvailable } from "./gps.js";

const PAGES = {
  home: renderHome,
  mappa: renderMappa,
  profilo: renderProfilo,
  giornaliero: () => pageComingSoon("Giornaliero e record", "Fase 5", "Riepilogo giornaliero con distanza a piedi, passi, scalini, calorie, tempo attivo (veicolo a parte), mappa del giorno e luoghi.", "calendar"),
  benessere: () => pageComingSoon("Benessere", "Fase 6", "Contatore acqua, obiettivo giornaliero, guida alimentare.", "heart"),
  alimenti: () => pageComingSoon("Alimenti", "Fase 6", "Ricerca alimenti, preferiti, ricette. Fonti: CREA e Open Food Facts.", "food"),
  certificati: () => pageComingSoon("Certificati", "Fase 6", "Attestato a obiettivo settimanale, bronzo/argento/oro.", "award"),
  contatti: () => pageComingSoon("Contatti", "Fase 7", "Foto, nome, telefono, email e sito del webmaster.", "phone"),
  manuale: renderManuale,
  faq: () => pageComingSoon("Domande frequenti", "Fase 7", "Domande e risposte brevi.", "question"),
  webmaster: () => pageComingSoon("Pannello webmaster", "Fase 7", "Console riservata: statistiche, OTP, parametri, bug.", "settings"),
};

export function renderPage(name) {
  const fn = PAGES[name] || PAGES.home;
  document.getElementById("view").innerHTML = fn();
  bindPageEvents(name);
  document.querySelectorAll(".drawer__nav [data-page]").forEach((a) => a.setAttribute("aria-current", a.dataset.page === name ? "page" : "false"));
  document.getElementById("burgerBtn")?.addEventListener("click", () => { document.getElementById("drawer")?.classList.add("open"); document.getElementById("drawerScrim")?.classList.add("open"); });
}

function renderHome() {
  const p = state.profile || {}, g = goals(), live = state.live, week = state.week || [];
  const dow = ["dom","lun","mar","mer","gio","ven","sab"];
  const weekHTML = week.map((d, i) => { const idx = new Date(d.data + "T00:00:00").getDay(); return `<div class="day ${i === week.length-1 ? "today" : ""}"><span class="dow">${dow[idx]}</span><span class="dot"></span></div>`; }).join("");
  const b = bilancio();
  return `<section class="page" id="page-home">
    <div class="hero" role="region" aria-label="Intestazione home">
      <div class="hero__topbar"><span class="hero__logo ${p.animazioni_attive ? "anim" : "static"}" aria-hidden="true"></span><div class="hero__user"><span class="name" data-user-name>${p.nome || "Ospite"}</span>${avatarHTML(p)}</div><button id="burgerBtn" class="burger" aria-label="Apri menu">${ICONS.burger}</button></div>
      <div class="hero__inner"><p class="hero__saluto" id="saluto">Buongiorno</p><h1 class="hero__title">Pronto a contare i tuoi passi veri?</h1>
        <div class="live-counters" aria-live="polite"><div class="cell"><span class="lbl">Passi</span><span class="val" data-live-passi>${live.passi.toLocaleString("it-IT")}</span></div><div class="cell"><span class="lbl">Distanza</span><span class="val" data-live-distanza>${(live.distanza_m/1000).toFixed(2)} <small>km</small></span></div><div class="cell"><span class="lbl">Scalini</span><span class="val" data-live-scalini>${live.scalini}</span></div><div class="cell"><span class="lbl">Calorie</span><span class="val" data-live-kcal>${Math.round(live.kcal)} <small>kcal</small></span></div><div class="stato" data-sensor-state><span class="stato-dot still"></span> Fermo</div></div>
        <button id="btnStart" class="btn btn--primary btn--lg btn--block">${ICONS.play} Buongiorno, inizia</button><button id="btnStairs" class="btn btn--ghost btn--block">${ICONS.stairs} Sto facendo le scale</button></div></div>
    <div class="card mt-3"><h3 class="card__title">${ICONS.bolt} Obiettivo di oggi</h3>${ring(live.passi, g.passi, "passi")}<div class="stat-row mt-2"><span class="k">Acqua</span><span class="v" data-live-acqua>${Math.round(live.acqua_ml)} <small>/ ${hydrationTarget()} ml</small></span></div>${progress(live.acqua_ml, hydrationTarget(), "acciaio")}<button id="btnWater" class="btn btn--ghost btn--block mt-2">${ICONS.water} Aggiungi un bicchiere (+200 ml)</button></div>
    <div class="card mt-3"><h3 class="card__title">${ICONS.calendar} Ultimi 7 giorni</h3><div class="week-strip">${weekHTML}</div><p class="text-muted mt-2" style="font-size:var(--fs-xs)">Lo storico si compone nella Fase 5.</p></div>
    <div class="card mt-3"><h3 class="card__title">${ICONS.heart} Totali della settimana</h3><div class="stat-row"><span class="k">Passi</span><span class="v">0 <small>/ ${g.passi.toLocaleString("it-IT")}</small></span></div>${progress(0, g.passi)}<div class="stat-row mt-2"><span class="k">Calorie attive</span><span class="v">0 <small>/ ${g.kcal} kcal</small></span></div>${progress(0, g.kcal, "arancione")}<hr class="sep"><div class="hint-box">Confronto con la settimana precedente: disponibile dalla Fase 5.</div></div>
    <div class="card mt-3"><h3 class="card__title">${ICONS.bolt} Calorie e bilancio (Fase 4)</h3><div class="stat-row"><span class="k">Minuti aerobici</span><span class="v">${aerobiciMin()} <small>min</small></span></div><div class="stat-row"><span class="k">Calorie attive</span><span class="v">${Math.round(live.kcal)} <small>kcal</small></span></div>${b.fabbisogno == null ? `<p class="text-muted" style="font-size:var(--fs-xs)">Inserisci peso, altezza, età e sesso in Profilo per il fabbisogno.</p>` : `<div class="stat-row"><span class="k">Fabbisogno giornaliero</span><span class="v">${b.fabbisogno} <small>kcal</small></span></div><div class="stat-row"><span class="k">Target (deficit ${b.deficit} kcal)</span><span class="v">${b.target} <small>kcal</small></span></div>${progress(b.consumate, b.fabbisogno, "arancione")}<p class="text-muted mt-2" style="font-size:var(--fs-xs)">${b.messaggio}</p>`}</div>
    <div class="hint-box mt-3"><strong>Fase 4 attiva</strong>: scalini automatici (accelerometro + barometro opzionale), calorie dinamiche da velocità GPS (MET 2 lenta → 6.5 corsa → 7.5 scale), minuti aerobici e bilancio con deficit sicuro 300-500 kcal (mai sotto 1200). GPS e mappa restano attivi dalla Fase 3.</div>
  </section>`;
}

/* P2: MAPPA (Leaflet/OSM) */
let leafletReady = false, leafletMap = null, trackLayer = null, vehicleLayer = null, posMarker = null, accCircle = null;
function loadLeaflet() {
  if (leafletReady || window.L) { leafletReady = true; return Promise.resolve(true); }
  return new Promise((resolve) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(css);
    const s = document.createElement("script"); s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"; s.onload = () => { leafletReady = true; resolve(true); }; s.onerror = () => resolve(false); document.head.appendChild(s);
  });
}
function renderMappa() {
  const fix = lastFixData(), gpsOk = gpsAvailable();
  return `<section class="page" id="page-mappa"><header class="app-topbar"><h1 class="app-topbar__title">Percorso e mappa</h1><button id="burgerBtn" class="burger" aria-label="Apri menu">${ICONS.burger}</button></header>
    <div class="card mt-3" style="padding:0;overflow:hidden"><div id="leafletMap" style="height:60vh;min-height:320px;background:var(--bg-riquadro-2)"></div></div>
    <div class="card mt-3"><h3 class="card__title">${ICONS.map} Tracciato live</h3><div class="stat-row"><span class="k">GPS</span><span class="v" style="font-size:var(--fs-sm)" data-gps-status>${gpsOk ? (state.gpsActive ? "Attivo" : "Non avviato") : "Non disponibile"}</span></div><div class="stat-row"><span class="k">Ultima posizione</span><span class="v" style="font-size:var(--fs-sm)" data-gps-fix>${fix ? fix.lat.toFixed(5)+", "+fix.lng.toFixed(5) : "—"}</span></div><div class="stat-row"><span class="k">Accuracy</span><span class="v" style="font-size:var(--fs-sm)" data-gps-acc>${fix ? Math.round(fix.accuracy_m)+" m" : "—"}</span></div><div class="stat-row"><span class="k">Velocità</span><span class="v" style="font-size:var(--fs-sm)" data-gps-speed>${fix && fix.speed_kmh != null ? fix.speed_kmh.toFixed(1)+" km/h" : "—"}</span></div><hr class="sep"><p style="font-size:var(--fs-sm);color:var(--fg-su-notte-debole)">Tracciato <strong style="color:var(--verde)">verde</strong> = a piedi, <strong style="color:var(--grigio)">grigio tratteggiato</strong> = in veicolo.</p>${state.gpsError ? `<div class="hint-box mt-2">${state.gpsError}</div>` : ""}</div>
    <div class="hint-box mt-3">Avvia la sessione dalla Home per registrare il tracciato.</div></section>`;
}
function bindMappa() {
  loadLeaflet().then((ok) => {
    const el = document.getElementById("leafletMap"); if (!el) return;
    if (!ok) { el.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:var(--muted);text-align:center;padding:var(--sp-3)">Mappa non disponibile offline.</div>'; return; }
    leafletMap = L.map(el).setView([41.9, 12.5], 6);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap", maxZoom: 19 }).addTo(leafletMap);
    setTimeout(() => leafletMap.invalidateSize(), 200);
    drawTrack();
  });
}
function drawTrack() {
  if (!leafletMap || !window.L) return;
  [trackLayer, vehicleLayer, posMarker, accCircle].forEach((l) => { if (l) leafletMap.removeLayer(l); });
  trackLayer = vehicleLayer = posMarker = accCircle = null;
  const pts = trackData(); if (pts.length === 0) return;
  const walkSegs = [], vehSegs = []; let cur = [], curState = pts[0].stato;
  for (const p of pts) { if (p.stato !== curState) { if (cur.length) (curState === "vehicle" ? vehSegs : walkSegs).push(cur); cur = []; curState = p.stato; } cur.push([p.lat, p.lng]); }
  if (cur.length) (curState === "vehicle" ? vehSegs : walkSegs).push(cur);
  for (const seg of walkSegs) if (seg.length >= 2) trackLayer = L.polyline(seg, { color: "#4CAF7D", weight: 4, opacity: 0.9 }).addTo(leafletMap);
  for (const seg of vehSegs) if (seg.length >= 2) vehicleLayer = L.polyline(seg, { color: "#6B7785", weight: 4, opacity: 0.8, dashArray: "8,8" }).addTo(leafletMap);
  const last = pts[pts.length - 1];
  posMarker = L.circleMarker([last.lat, last.lng], { radius: 7, color: "#DCC89A", fillColor: "#DCC89A", fillOpacity: 1 }).addTo(leafletMap);
  if (last.accuracy_m && last.accuracy_m < 200) accCircle = L.circle([last.lat, last.lng], { radius: last.accuracy_m, color: "#456A85", fillOpacity: 0.08 }).addTo(leafletMap);
  leafletMap.setView([last.lat, last.lng], 16);
}

function renderProfilo() {
  const p = state.profile || {}, g = goals(), bmrVal = bmr(p), supp = sensorSupport(), stima = stimaPassoCm(p.altezza_cm, p.sesso, p.eta);
  const avatarOpts = ["avatar-1","avatar-2","avatar-3","avatar-4","avatar-5"].map((n) => `<button class="avatar-opt" data-avatar="${n}" aria-pressed="${p.avatar_tipo==="avatar"&&p.avatar_ref===n}"><img src="assets/img/avatars/${n}.png" alt="Avatar ${n}"></button>`).join("");
  const skins = [{id:"base",nm:"Base",bg:"linear-gradient(135deg,#0B1628,#02091A)"},{id:"chiara",nm:"Chiara",bg:"linear-gradient(135deg,#F4F6F9,#E7ECF2)"},{id:"contrasto",nm:"Contrasto alto",bg:"#000000"},{id:"oro",nm:"Tema oro",bg:"linear-gradient(135deg,#1A1306,#2A1F0C)"},{id:"arancione",nm:"Tema arancione",bg:"linear-gradient(135deg,#1B0F06,#2C180A)"},{id:"personalizzata",nm:"Personalizzata",bg:"repeating-linear-gradient(45deg,#0B1628,#0B1628 10px,#122236 10px,#122236 20px)"}];
  const skinHTML = skins.map((s) => `<button class="skin-opt" data-skin="${s.id}" aria-pressed="${p.skin_id===s.id}"><div class="sw" style="background:${s.bg};"></div><div class="nm">${s.nm}</div></button>`).join("");
  return `<section class="page" id="page-profilo"><header class="app-topbar"><h1 class="app-topbar__title">Profilo e personalizzazione</h1><button id="burgerBtn" class="burger" aria-label="Apri menu">${ICONS.burger}</button></header>
    <form id="profileForm" class="mt-3" novalidate>
      <div class="card"><h3 class="card__title">${ICONS.user} Dati biometrici</h3><div class="field"><label for="f-nome">Nome visualizzato</label><input id="f-nome" name="nome" type="text" required maxlength="40" placeholder="Come vuoi essere chiamato" value="${escapeAttr(p.nome)}"></div><div class="field-row"><div class="field"><label for="f-eta">Età</label><input id="f-eta" name="eta" type="number" value="${p.eta ?? ""}"></div><div class="field"><label for="f-sesso">Sesso</label><select id="f-sesso" name="sesso"><option value="">—</option><option value="donna" ${p.sesso=="donna"?"selected":""}>Donna</option><option value="uomo" ${p.sesso==="uomo"?"selected":""}>Uomo</option><option value="altro" ${p.sesso==="altro"?"selected":""}>Altro</option></select></div></div><div class="field-row"><div class="field"><label for="f-alt">Altezza (cm)</label><input id="f-alt" name="altezza_cm" type="number" value="${p.altezza_cm ?? ""}"></div><div class="field"><label for="f-peso">Peso (kg)</label><input id="f-peso" name="peso_kg" type="number" step="0.1" value="${p.peso_kg ?? ""}"></div></div><div class="field"><label for="f-zona">Città o zona</label><input id="f-zona" name="zona" type="text" value="${escapeAttr(p.zona)}"></div><div class="field"><label>Modalità</label><div class="seg" role="group"><button type="button" data-modalita="standard" aria-pressed="${p.modalita==="standard"}">Standard</button><button type="button" data-modalita="motoria" aria-pressed="${p.modalita==="motoria"}">Motoria</button></div></div></div>
      <div class="card"><h3 class="card__title">${ICONS.bolt} Calibrazione del passo</h3><div class="field-row"><div class="field"><label for="f-passo">Lunghezza passo (cm)</label><input id="f-passo" name="passo_cm" type="number" value="${p.passo_cm ?? stima ?? 70}"></div><div class="field"><label for="f-sens">Sensibilità</label><input id="f-sens" name="sensibilita_acc" type="number" step="0.1" value="${p.sensibilita_acc ?? 1.2}"></div></div><div class="field-row"><div class="field"><label for="f-alzata">Alzata scalino (cm)</label><input id="f-alzata" name="alzata_scalino_cm" type="number" step="0.5" value="${p.alzata_scalino_cm ?? 17}"></div><div class="field"><label for="f-sforzo">Fattore sforzo</label><input id="f-sforzo" name="fattore_sforzo" type="number" step="0.05" value="${p.fattore_sforzo ?? 1.0}"></div></div></div>
      <div class="card"><h3 class="card__title">${ICONS.bolt} Calibrazione guidata</h3><div class="field-row"><div class="field"><label for="cal-passi">Passi contati a mano</label><input id="cal-passi" type="number" placeholder="es. 20"></div><div class="field"><label for="cal-metri">Metri percorsi</label><input id="cal-metri" type="number" step="0.1" placeholder="es. 15"></div></div><button type="button" id="btnCalPassi" class="btn btn--primary btn--block">Calibra con tratto noto</button><hr class="sep"><div class="field"><label for="cal-100m">Passi su 100 m</label><input id="cal-100m" type="number" placeholder="es. 135"></div><button type="button" id="btnCal100m" class="btn btn--ghost btn--block">Calibra su 100 m</button><hr class="sep"><p style="font-size:var(--fs-sm)">Sensibilità: <strong id="sensVal">${p.sensibilita_acc ?? 1.2}</strong> g</p><div class="row"><button type="button" id="btnSensUp" class="btn btn--ghost">Alza</button><button type="button" id="btnSensDown" class="btn btn--ghost">Abbassa</button></div></div>
      <div class="card"><h3 class="card__title">${ICONS.award} Obiettivi giornalieri</h3><div class="field-row"><div class="field"><label for="f-ob-passi">Passi</label><input id="f-ob-passi" name="ob-passi" type="number" value="${p.obiettivi?.passi ?? 8000}"></div><div class="field"><label for="f-ob-kcal">Calorie</label><input id="f-ob-kcal" name="ob-kcal" type="number" value="${p.obiettivi?.kcal ?? 400}"></div></div><div class="field"><label for="f-ob-acqua">Acqua (ml)</label><input id="f-ob-acqua" name="ob-acqua" type="number" value="${p.obiettivi?.acqua_ml ?? 2000}"></div>${bmrVal ? `<p class="text-muted">BMR: <strong>${bmrVal} kcal/giorno</strong>. Fabbisogno: <strong>${fabbisogno() ?? "—"} kcal</strong></p>` : ""}</div>
      <div class="card"><h3 class="card__title">${ICONS.user} Avatar</h3><div class="field"><label for="f-foto">Foto (opzionale)</label><input id="f-foto" type="file" accept="image/*"></div><div class="avatar-grid">${avatarOpts}<button class="avatar-opt initials" data-avatar="initials" aria-pressed="${p.avatar_tipo==="initials"}">Iniziali</button></div></div>
      <div class="card"><h3 class="card__title">${ICONS.bolt} Skin</h3><div class="skin-grid">${skinHTML}</div><div class="field mt-2" id="customSkinField" ${p.skin_id!=="personalizzata"?"hidden":""}><label for="f-skinimg">Sfondo personalizzato</label><input id="f-skinimg" type="file" accept="image/*"></div></div>
      <div class="card"><h3 class="card__title">${ICONS.heart} Accessibilità</h3><label class="toggle"><input id="f-anim" type="checkbox" ${p.animazioni_attive?"checked":""}><span>Animazioni attive</span></label></div>
      <div class="card"><h3 class="card__title">${ICONS.info} Supporto sensori</h3><div class="stat-row"><span class="k">Accelerometro</span><span class="v text-${supp.motion?"oro":"arancione"}" style="font-size:var(--fs-sm)">${supp.motion?"Sì":"No"}</span></div><div class="stat-row"><span class="k">GPS</span><span class="v text-${supp.geolocation?"oro":"arancione"}" style="font-size:var(--fs-sm)">${supp.geolocation?"Sì":"No"}</span></div><div class="stat-row"><span class="k">Barometro</span><span class="v text-${supp.barometer?"oro":"arancione"}" style="font-size:var(--fs-sm)">${supp.barometer?"Sì":"No"}</span></div><div class="stat-row"><span class="k">Wake Lock</span><span class="v text-${supp.wakeLock?"oro":"arancione"}" style="font-size:var(--fs-sm)">${supp.wakeLock?"Sì":"No"}</span></div></div>
      <div class="card"><h3 class="card__title">${ICONS.lock} Privacy</h3><p style="font-size:var(--fs-sm)">Nome, percorsi, foto e storico restano sul dispositivo (IndexedDB). Al server solo dati anonimi.</p><p class="text-muted" style="font-size:var(--fs-xs)">Install UUID: <code>${p.install_uuid ? p.install_uuid.slice(0,8)+"…" : "—"}</code></p></div>
      <button type="submit" class="btn btn--primary btn--lg btn--block mt-3">Salva profilo</button></form></section>`;
}

function renderManuale() {
  return `<section class="page" id="page-manuale"><header class="app-topbar"><h1 class="app-topbar__title">Manuale dell'app</h1><button id="burgerBtn" class="burger" aria-label="Apri menu">${ICONS.burger}</button></header>
    <article class="card mt-3"><h2>Come conta i passi</h2><p>Accelerometro: peak detection, filtro passa-basso, soglia calibrata, validazione (≥4 passi coerenti, intervallo 0.25–2.0 s). Telefono fermo = 0 passi.</p>
      <h2 class="mt-3">Stati</h2><ul><li><strong>Fermo:</strong> 10s micro-movimenti → delta 0.</li><li><strong>A piedi:</strong> ≥4 passi coerenti.</li><li><strong>Scale:</strong> automatiche (picco alto o barometro) o pulsante manuale.</li><li><strong>In veicolo:</strong> GPS > 25 km/h per 10s.</li><li><strong>In pausa:</strong> schermo spento.</li></ul>
      <h2 class="mt-3">Calorie</h2><p>MET dinamico da velocità GPS: ~2 lenta, 3-4 sostenuta, 5-6.5 corsa, 7.5 scale. Fabbisogno: BMR (Mifflin-St Jeor) × fattore attività. Bilancio con deficit sicuro 300-500 kcal, mai sotto 1200. Stima indicativa.</p>
      <p class="text-muted mt-3" style="font-size:var(--fs-xs)">Testo del code agent; il webmaster potrà modificarlo (Fase 7).</p></article></section>`;
}

function bindPageEvents(name) {
  if (name === "home") bindHome();
  else if (name === "profilo") bindProfilo();
  else if (name === "mappa") bindMappa();
}

function bindHome() {
  const saluto = document.getElementById("saluto");
  if (saluto) { const h = new Date().getHours(); saluto.textContent = h < 12 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera"; }
  document.getElementById("btnWater")?.addEventListener("click", async () => { await addWater(200); toast("Bicchiere aggiunto"); });
  document.getElementById("btnStart")?.addEventListener("click", async () => {
    const ok = await requestMotionPermission(); if (!ok) { toast("Permesso sensori negato"); return; }
    if (state.sessionActive) { stopSensors(); toast(`Sessione fermata. Passi: ${state.live.passi}`); document.getElementById("btnStart").innerHTML = `${ICONS.play} Buongiorno, inizia`; }
    else { const s = await startSensors(); if (!s) { toast("Sensori non avviabili"); return; } toast("Sessione avviata"); document.getElementById("btnStart").innerHTML = `${ICONS.stop} Ferma`; }
  });
  const btnStairs = document.getElementById("btnStairs");
  btnStairs?.addEventListener("click", () => {
    if (!state.sessionActive) { toast("Avvia prima la sessione"); return; }
    if (manualStairsActive()) { stopManualStairs(); btnStairs.innerHTML = `${ICONS.stairs} Sto facendo le scale`; btnStairs.classList.remove("btn--accent"); btnStairs.classList.add("btn--ghost"); toast("Scale off"); }
    else { startManualStairs(300000); btnStairs.innerHTML = `${ICONS.stairs} Finisci scale`; btnStairs.classList.remove("btn--ghost"); btnStairs.classList.add("btn--accent"); toast("Scale on"); }
  });
}

function bindProfilo() {
  const form = document.getElementById("profileForm");
  document.querySelectorAll("[data-modalita]").forEach((b) => b.addEventListener("click", () => { document.querySelectorAll("[data-modalita]").forEach((x) => x.setAttribute("aria-pressed", "false")); b.setAttribute("aria-pressed", "true"); }));
  document.querySelectorAll("[data-avatar]").forEach((b) => b.addEventListener("click", () => { document.querySelectorAll("[data-avatar]").forEach((x) => x.setAttribute("aria-pressed", "false")); b.setAttribute("aria-pressed", "true"); }));
  document.querySelectorAll("[data-skin]").forEach((b) => b.addEventListener("click", () => { document.querySelectorAll("[data-skin]").forEach((x) => x.setAttribute("aria-pressed", "false")); b.setAttribute("aria-pressed", "true"); const id = b.dataset.skin; applySkin(id, state.profile.skin_custom_ref); document.getElementById("customSkinField").hidden = id !== "personalizzata"; }));
  document.getElementById("f-foto")?.addEventListener("change", (e) => { const f = e.target.files?.[0]; if (!f) return; resizeImg(f, 256).then((d) => { state.profile = { ...state.profile, avatar_tipo: "foto", avatar_ref: d }; toast("Foto caricata"); }); });
  document.getElementById("f-skinimg")?.addEventListener("change", (e) => { const f = e.target.files?.[0]; if (!f) return; resizeImg(f, 1200).then((d) => { state.profile = { ...state.profile, skin_custom_ref: d }; applySkin("personalizzata", d); toast("Sfondo impostato"); }); });
  document.getElementById("btnCalPassi")?.addEventListener("click", async () => { const passi = parseInt(document.getElementById("cal-passi").value, 10); const metri = parseFloat(document.getElementById("cal-metri").value); if (!passi || !metri) { toast("Inserisci passi e metri"); return; } const pr = await calibraConPassi(passi, metri); toast(`Passo = ${pr.passo_cm} cm`); document.getElementById("f-passo").value = pr.passo_cm; });
  document.getElementById("btnCal100m")?.addEventListener("click", async () => { const passi = parseInt(document.getElementById("cal-100m").value, 10); if (!passi) { toast("Inserisci i passi"); return; } const pr = await calibraCon100m(passi); toast(`Passo = ${pr.passo_cm} cm`); document.getElementById("f-passo").value = pr.passo_cm; });
  const updSens = () => { const el = document.getElementById("sensVal"); if (el) el.textContent = state.profile?.sensibilita_acc ?? 1.2; };
  document.getElementById("btnSensUp")?.addEventListener("click", async () => { const pr = await calibraSensibilita("alza"); updSens(); document.getElementById("f-sens").value = pr.sensibilita_acc; toast(`Sensibilità: ${pr.sensibilita_acc} g`); });
  document.getElementById("btnSensDown")?.addEventListener("click", async () => { const pr = await calibraSensibilita("abbassa"); updSens(); document.getElementById("f-sens").value = pr.sensibilita_acc; toast(`Sensibilità: ${pr.sensibilita_acc} g`); });
  form?.addEventListener("submit", async (ev) => {
    ev.preventDefault(); const fd = new FormData(form); const nome = (fd.get("nome") || "").toString().trim();
    if (!nome) { toast("Inserisci un nome"); return; }
    const modalita = document.querySelector("[data-modalita][aria-pressed='true']")?.dataset.modalita || "standard";
    const avatarBtn = document.querySelector("[data-avatar][aria-pressed='true']");
    const avatar_tipo = avatarBtn?.dataset.avatar === "initials" ? "initials" : avatarBtn ? "avatar" : state.profile.avatar_tipo;
    const avatar_ref = avatar_tipo === "avatar" ? avatarBtn.dataset.avatar : state.profile.avatar_ref;
    const skin_id = document.querySelector("[data-skin][aria-pressed='true']")?.dataset.skin || state.profile.skin_id;
    await updateProfile({ nome, eta: numOr(fd.get("eta")), sesso: fd.get("sesso") || "", altezza_cm: numOr(fd.get("altezza_cm")), peso_kg: numOr(fd.get("peso_kg")), zona: fd.get("zona") || "", modalita, passo_cm: numOr(fd.get("passo_cm")), sensibilita_acc: numOr(fd.get("sensibilita_acc")), alzata_scalino_cm: numOr(fd.get("alzata_scalino_cm")), fattore_sforzo: numOr(fd.get("fattore_sforzo")), obiettivi: { passi: numOr(fd.get("ob-passi")) || 8000, kcal: numOr(fd.get("ob-kcal")) || 400, acqua_ml: numOr(fd.get("ob-acqua")) || 2000 }, avatar_tipo, avatar_ref, skin_id, skin_custom_ref: state.profile.skin_custom_ref, animazioni_attive: document.getElementById("f-anim").checked });
    applySkin(skin_id, state.profile.skin_custom_ref); applyAnimations(document.getElementById("f-anim").checked); toast("Profilo salvato");
  });
}

function escapeAttr(s) { return String(s||"").replace(/"/g, "&quot;").replace(/</g, "&lt;"); }
function numOr(v) { const n = parseFloat(v); return isNaN(n) ? null : n; }
function resizeImg(file, max) { return new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const sc = Math.min(1, max / Math.max(img.width, img.height)); const w = Math.round(img.width*sc), h = Math.round(img.height*sc); const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(img, 0, 0, w, h); resolve(c.toDataURL("image/jpeg", 0.82)); }; img.onerror = reject; img.src = r.result; }; r.onerror = reject; r.readAsDataURL(file); }); }
