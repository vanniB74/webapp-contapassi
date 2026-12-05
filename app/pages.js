/* ============================================================================
   Contapassi PWA — Pagine (Fase 1)
   P1 Home (shell con hero, logo, contatori live, striscia 7 giorni)
   P3 Profilo e personalizzazione (funzionale, persiste su S1)
   P2/P4/P5/P7/P8/P9/P10/P6: placeholder onesti che indicano la fase successiva.
   Nessuna pagina legge i sensori: ogni pagina parla solo con i silos assegnati.
   ========================================================================== */
import { state, updateProfile, goals, stimaPassoCm, bmr, hydrationTarget, addWater, applySkin, applyAnimations, togglePreferito } from "./store.js";
import { ICONS, toast, avatarHTML, progress, ring, pageComingSoon } from "./ui.js";
import { startSensors, stopSensors, sensorSupport, requestMotionPermission } from "./sensors.js";

const PAGES = {
  home: renderHome,
  mappa: () => pageComingSoon("Percorso e mappa", "Fase 3", "Mappa live con Google Maps (o Leaflet di ripiego), tracciato verde a piedi e grigio in veicolo, luoghi di interesse con Places API. Il rilevamento veicolo scatta sopra 25 km/h per 10 secondi consecutivi.", "map"),
  profilo: renderProfilo,
  giornaliero: () => pageComingSoon("Giornaliero e record", "Fase 5", "Riepilogo giornaliero con distanza a piedi, passi, scalini, calorie, tempo attivo (veicolo a parte), immagine della mappa del giorno e luoghi visitati. Consolidamento atomico e idempotente da S2 a S3.", "calendar"),
  benessere: () => pageComingSoon("Benessere", "Fase 6", "Contatore acqua a un tocco, obiettivo giornaliero adattato a peso e attività, guida alimentare breve e solo informativa.", "heart"),
  alimenti: () => pageComingSoon("Alimenti", "Fase 6", "Ricerca alimenti con calorie, carboidrati e proteine per 100 g e per porzione, preferiti consultabili offline, ricette collegate. Fonti: tabelle CREA e Open Food Facts.", "food"),
  certificati: () => pageComingSoon("Certificati", "Fase 6", "Attestato condivisibile e stampabile (PDF o immagine) a obiettivo settimanale raggiunto, con livelli bronzo, argento e oro. Emesso solo se sensor_verified è true e is_demo è false.", "award"),
  contatti: () => pageComingSoon("Contatti", "Fase 7", "Foto, nome, telefono, email e sito ufficiale del webmaster, letti da webmaster_public nella copia locale (content_cache). Funzionano anche offline.", "phone"),
  manuale: renderManuale,
  faq: () => pageComingSoon("Domande frequenti", "Fase 7", "Domande e risposte brevi, modificabili dal webmaster. Pagina separata dal manuale.", "question"),
  webmaster: () => pageComingSoon("Pannello webmaster", "Fase 7", "Console riservata al webmaster: statistiche anonime, richieste OTP in attesa, parametri (soglia veicolo, raggio luoghi, modalità demo), registro cambi di stato, gestione contenuti e report bug. Visibile solo dopo il login.", "settings"),
};

export function renderPage(name) {
  const fn = PAGES[name] || PAGES.home;
  const html = fn();
  const main = document.getElementById("view");
  main.innerHTML = html;
  main.scrollTop = 0;
  bindPageEvents(name);
  document.querySelectorAll(".drawer__nav [data-page]").forEach((a) => {
    a.setAttribute("aria-current", a.dataset.page === name ? "page" : "false");
  });
  document.getElementById("burgerBtn")?.addEventListener("click", () => {
    document.getElementById("drawer")?.classList.add("open");
    document.getElementById("drawerScrim")?.classList.add("open");
  });
}

function renderHome() {
  const p = state.profile || {};
  const g = goals();
  const live = state.live;
  const week = state.week || [];
  const dow = ["dom","lun","mar","mer","gio","ven","sab"];

  const weekHTML = week.map((d, i) => {
    const idx = new Date(d.data + "T00:00:00").getDay();
    const isToday = i === week.length - 1;
    const cls = isToday ? "today" : "";
    return `<div class="day ${cls}"><span class="dow">${dow[idx]}</span><span class="dot"></span></div>`;
  }).join("");

  return `
  <section class="page" id="page-home">
    <div class="hero" role="region" aria-label="Intestazione home">
      <div class="hero__topbar">
        <span class="hero__logo ${p.animazioni_attive ? "anim" : "static"}" aria-hidden="true"></span>
        <div class="hero__user">
          <span class="name" data-user-name>${p.nome || "Ospite"}</span>
          ${avatarHTML(p)}
        </div>
        <button id="burgerBtn" class="burger" aria-label="Apri menu" aria-controls="drawer" aria-expanded="false">${ICONS.burger}</button>
      </div>
      <div class="hero__inner">
        <p class="hero__saluto" id="saluto">Buongiorno</p>
        <h1 class="hero__title">Pronto a contare i tuoi passi veri?</h1>

        <div class="live-counters" aria-live="polite">
          <div class="cell"><span class="lbl">Passi</span><span class="val" data-live-passi>${live.passi.toLocaleString("it-IT")}</span></div>
          <div class="cell"><span class="lbl">Distanza</span><span class="val" data-live-distanza>${(live.distanza_m/1000).toFixed(2)} <small>km</small></span></div>
          <div class="cell"><span class="lbl">Scalini</span><span class="val" data-live-scalini>${live.scalini}</span></div>
          <div class="cell"><span class="lbl">Calorie</span><span class="val" data-live-kcal>${Math.round(live.kcal)} <small>kcal</small></span></div>
          <div class="stato" data-sensor-state><span class="stato-dot still"></span> Fermo</div>
        </div>

        <button id="btnStart" class="btn btn--primary btn--lg btn--block">${ICONS.play} Buongiorno, inizia</button>
      </div>
    </div>

    <div class="card mt-3">
      <h3 class="card__title">${ICONS.bolt} Obiettivo di oggi</h3>
      ${ring(live.passi, g.passi, "passi")}
      <div class="stat-row mt-2"><span class="k">Acqua</span><span class="v" data-live-acqua>${Math.round(live.acqua_ml)} <small>/ ${hydrationTarget()} ml</small></span></div>
      ${progress(live.acqua_ml, hydrationTarget(), "acciaio")}
      <button id="btnWater" class="btn btn--ghost btn--block mt-2">${ICONS.water} Aggiungi un bicchiere (+200 ml)</button>
    </div>

    <div class="card mt-3">
      <h3 class="card__title">${ICONS.calendar} Ultimi 7 giorni</h3>
      <div class="week-strip">${weekHTML}</div>
      <p class="text-muted mt-2" style="font-size:var(--fs-xs)">Lo storico giornaliero si compone nella Fase 5. Per ora la striscia è vuota: nessun dato inventato.</p>
    </div>

    <div class="card mt-3">
      <h3 class="card__title">${ICONS.heart} Totali della settimana</h3>
      <div class="stat-row"><span class="k">Passi</span><span class="v">0 <small>/ ${g.passi.toLocaleString("it-IT")}</small></span></div>
      ${progress(0, g.passi)}
      <div class="stat-row mt-2"><span class="k">Calorie attive</span><span class="v">0 <small>/ ${g.kcal} kcal</small></span></div>
      ${progress(0, g.kcal, "arancione")}
      <div class="stat-row mt-2"><span class="k">Distanza a piedi</span><span class="v">0,00 <small>km</small></span></div>
      ${progress(0, 5000, "verde")}
      <hr class="sep">
      <div class="hint-box">Confronto con la settimana precedente: disponibile dalla Fase 5, quando esiste almeno uno storico consolidato.</div>
    </div>

    <div class="hint-box mt-3">I sensori (accelerometro, GPS, barometro) e il conteggio passi veritiero arrivano nella <strong>Fase 2</strong>. Nel frattempo l'app mostra sempre lo stato reale: mai un valore fisso o inventato.</div>
  </section>`;
}

function renderProfilo() {
  const p = state.profile || {};
  const g = goals();
  const bmrVal = bmr(p);
  const supp = sensorSupport();
  const stima = stimaPassoCm(p.altezza_cm, p.sesso, p.eta);

  const avatarOpts = ["avatar-1","avatar-2","avatar-3","avatar-4","avatar-5"]
    .map((n) => `<button class="avatar-opt" data-avatar="${n}" aria-pressed="${p.avatar_tipo==="avatar"&&p.avatar_ref===n}"><img src="assets/img/avatars/${n}.png" alt="Avatar ${n}"></button>`).join("");

  const skins = [
    { id: "base", nm: "Base", bg: "linear-gradient(135deg,#0B1628,#02091A)", fg: "#C7B286" },
    { id: "chiara", nm: "Chiara", bg: "linear-gradient(135deg,#F4F6F9,#E7ECF2)", fg: "#8A7340" },
    { id: "contrasto", nm: "Contrasto alto", bg: "#000000", fg: "#FFD400" },
    { id: "oro", nm: "Tema oro", bg: "linear-gradient(135deg,#1A1306,#2A1F0C)", fg: "#E8C36A" },
    { id: "arancione", nm: "Tema arancione", bg: "linear-gradient(135deg,#1B0F06,#2C180A)", fg: "#FF8A33" },
    { id: "personalizzata", nm: "Personalizzata", bg: "repeating-linear-gradient(45deg,#0B1628,#0B1628 10px,#122236 10px,#122236 20px)", fg: "#DCC89A" },
  ];
  const skinHTML = skins.map((s) => `
    <button class="skin-opt" data-skin="${s.id}" aria-pressed="${p.skin_id===s.id}">
      <div class="sw" style="background:${s.bg};"></div>
      <div class="nm">${s.nm}</div>
    </button>`).join("");

  return `
  <section class="page" id="page-profilo">
    <header class="app-topbar">
      <h1 class="app-topbar__title">Profilo e personalizzazione</h1>
      <button id="burgerBtn" class="burger" aria-label="Apri menu" aria-controls="drawer" aria-expanded="false">${ICONS.burger}</button>
    </header>

    <form id="profileForm" class="mt-3" novalidate>
      <div class="card">
        <h3 class="card__title">${ICONS.user} Dati biometrici</h3>
        <div class="field">
          <label for="f-nome">Nome visualizzato</label>
          <input id="f-nome" name="nome" type="text" required maxlength="40" placeholder="Come vuoi essere chiamato" value="${escapeAttr(p.nome)}">
          <span class="hint">Fonte unica per home, intestazione e menu.</span>
        </div>
        <div class="field-row">
          <div class="field"><label for="f-eta">Età</label><input id="f-eta" name="eta" type="number" min="5" max="120" inputmode="numeric" value="${p.eta ?? ""}"></div>
          <div class="field"><label for="f-sesso">Sesso</label><select id="f-sesso" name="sesso"><option value="">—</option><option value="donna" ${p.sesso==="donna"?"selected":""}>Donna</option><option value="uomo" ${p.sesso==="uomo"?"selected":""}>Uomo</option><option value="altro" ${p.sesso==="altro"?"selected":""}>Altro</option></select></div>
        </div>
        <div class="field-row">
          <div class="field"><label for="f-alt">Altezza (cm)</label><input id="f-alt" name="altezza_cm" type="number" min="100" max="230" inputmode="numeric" value="${p.altezza_cm ?? ""}"></div>
          <div class="field"><label for="f-peso">Peso (kg)</label><input id="f-peso" name="peso_kg" type="number" min="20" max="250" step="0.1" inputmode="decimal" value="${p.peso_kg ?? ""}"></div>
        </div>
        <div class="field">
          <label for="f-zona">Città o zona (facoltativa, solo locale)</label>
          <input id="f-zona" name="zona" type="text" maxlength="60" placeholder="es. Roma Nord" value="${escapeAttr(p.zona)}">
          <span class="hint">Usata solo per meteo e mappe; resta sul dispositivo.</span>
        </div>
        <div class="field">
          <label>Modalità</label>
          <div class="seg" role="group" aria-label="Modalità">
            <button type="button" data-modalita="standard" aria-pressed="${p.modalita==="standard"}">Standard</button>
            <button type="button" data-modalita="motoria" aria-pressed="${p.modalita==="motoria"}">Motoria</button>
          </div>
          <span class="hint">La variante motoria abbassa le soglie, allarga la finestra tra i passi e propone obiettivi più prudenti.</span>
        </div>
      </div>

      <div class="card">
        <h3 class="card__title">${ICONS.bolt} Calibrazione del passo</h3>
        <div class="field-row">
          <div class="field"><label for="f-passo">Lunghezza passo (cm)</label><input id="f-passo" name="passo_cm" type="number" min="30" max="120" inputmode="numeric" value="${p.passo_cm ?? stima ?? 70}"><span class="hint">Stima da altezza/sesso/età: ${stima ? stima+" cm" : "manca l'altezza"}. Calibra con un tratto noto (Fase 2).</span></div>
          <div class="field"><label for="f-sens">Sensibilità accelerometro</label><input id="f-sens" name="sensibilita_acc" type="number" step="0.1" min="0.4" max="3" inputmode="decimal" value="${p.sensibilita_acc ?? 1.2}"></div>
        </div>
        <div class="field-row">
          <div class="field"><label for="f-alzata">Alzata scalino (cm)</label><input id="f-alzata" name="alzata_scalino_cm" type="number" min="10" max="25" step="0.5" inputmode="decimal" value="${p.alzata_scalino_cm ?? 17}"></div>
          <div class="field"><label for="f-sforzo">Fattore sforzo (variante motoria)</label><input id="f-sforzo" name="fattore_sforzo" type="number" step="0.05" min="0.5" max="2" inputmode="decimal" value="${p.fattore_sforzo ?? 1.0}"></div>
        </div>
        <div class="hint-box">Calibrazione guidata (cammini 20 passi o 100 m) e conteggio passi veritiero arrivano nella <strong>Fase 2</strong>.</div>
      </div>

      <div class="card">
        <h3 class="card__title">${ICONS.award} Obiettivi giornalieri</h3>
        <div class="field-row">
          <div class="field"><label for="f-ob-passi">Passi</label><input id="f-ob-passi" name="ob-passi" type="number" min="1000" max="30000" step="500" inputmode="numeric" value="${p.obiettivi?.passi ?? 8000}"></div>
          <div class="field"><label for="f-ob-kcal">Calorie attive</label><input id="f-ob-kcal" name="ob-kcal" type="number" min="50" max="2000" step="10" inputmode="numeric" value="${p.obiettivi?.kcal ?? 400}"></div>
        </div>
        <div class="field"><label for="f-ob-acqua">Acqua (ml)</label><input id="f-ob-acqua" name="ob-acqua" type="number" min="500" max="5000" step="50" inputmode="numeric" value="${p.obiettivi?.acqua_ml ?? 2000}"></div>
        ${bmrVal ? `<p class="text-muted">Metabolismo basale stimato (Mifflin-St Jeor): <strong>${bmrVal} kcal/giorno</strong>. Stima indicativa.</p>` : `<p class="text-muted">Il metabolismo basale compare quando inserisci peso, altezza, età e sesso.</p>`}
      </div>

      <div class="card">
        <h3 class="card__title">${ICONS.user} Avatar</h3>
        <div class="field"><label for="f-foto">Foto personale (opzionale, salvata solo sul dispositivo)</label><input id="f-foto" type="file" accept="image/*"></div>
        <div class="avatar-grid">${avatarOpts}<button class="avatar-opt initials" data-avatar="initials" aria-pressed="${p.avatar_tipo==="initials"}">Iniziali</button></div>
        <p class="text-muted mt-2" style="font-size:var(--fs-xs)">Senza scelta, l'app usa le iniziali del nome.</p>
      </div>

      <div class="card">
        <h3 class="card__title">${ICONS.bolt} Skin</h3>
        <div class="skin-grid">${skinHTML}</div>
        <div class="field mt-2" id="customSkinField" ${p.skin_id!=="personalizzata"?"hidden":""}>
          <label for="f-skinimg">Immagine di sfondo personalizzata</label>
          <input id="f-skinimg" type="file" accept="image/*">
          <span class="hint">Sullo sfondo viene steso uno strato scuro semitrasparente per garantire sempre la leggibilità.</span>
        </div>
      </div>

      <div class="card">
        <h3 class="card__title">${ICONS.heart} Accessibilità</h3>
        <label class="toggle"><input id="f-anim" type="checkbox" ${p.animazioni_attive?"checked":""}><span>Animazioni attive (logo e transizioni)</span></label>
        <p class="text-muted mt-2" style="font-size:var(--fs-xs)">Disattivando le animazioni il logo GIF diventa un'immagine fissa (primo fotogramma). Il sistema viene rispettato anche se chiede movimento ridotto.</p>
      </div>

      <div class="card">
        <h3 class="card__title">${ICONS.info} Supporto sensori su questo dispositivo</h3>
        <div class="stat-row"><span class="k">Accelerometro (DeviceMotion)</span><span class="v text-${supp.motion?"oro":"arancione"}" style="font-size:var(--fs-sm)">${supp.motion?"Disponibile":"Non disponibile"}</span></div>
        <div class="stat-row"><span class="k">Geolocalizzazione</span><span class="v text-${supp.geolocation?"oro":"arancione"}" style="font-size:var(--fs-sm)">${supp.geolocation?"Disponibile":"Non disponibile"}</span></div>
        <div class="stat-row"><span class="k">Wake Lock (schermo acceso)</span><span class="v text-${supp.wakeLock?"oro":"arancione"}" style="font-size:var(--fs-sm)">${supp.wakeLock?"Disponibile":"Non disponibile"}</span></div>
      </div>

      <div class="card">
        <h3 class="card__title">${ICONS.lock} Informativa privacy</h3>
        <p style="font-size:var(--fs-sm)">Nome, indirizzo, percorsi, foto e storico restano sul dispositivo (IndexedDB). Al server andranno solo dati anonimi (statistiche di utilizzo) e, solo durante la registrazione con Google, la tua email — cancellata a verifica conclusa o scaduta. Nessun segreto nel codice. La registrazione (Fase 7) è opzionale e per ora disattivata.</p>
        <p class="text-muted" style="font-size:var(--fs-xs)">Identificativo installazione (anonimo, non cambia mai): <code>${p.install_uuid ? p.install_uuid.slice(0,8)+"…" : "—"}</code></p>
      </div>

      <button type="submit" class="btn btn--primary btn--lg btn--block mt-3">Salva profilo</button>
    </form>
  </section>`;
}

function renderManuale() {
  return `
  <section class="page" id="page-manuale">
    <header class="app-topbar">
      <h1 class="app-topbar__title">Manuale dell'app</h1>
      <button id="burgerBtn" class="burger" aria-label="Apri menu" aria-controls="drawer" aria-expanded="false">${ICONS.burger}</button>
    </header>
    <article class="card mt-3">
      <h2>Come conta i passi</h2>
      <p>L'app usa l'accelerometro del telefono (DeviceMotion): rileva i picchi sul modulo dell'accelerazione, applica un filtro passa-basso, una soglia adattiva e un tempo minimo tra due passi. Un passo è valido solo se supera la soglia calibrata, se l'intervallo dal passo precedente è tra 0,25 e 2,0 secondi e se fa parte di una sequenza di almeno 4 passi coerenti; i primi passi della sequenza vengono recuperati quando la sequenza è confermata. Su iPhone il permesso va concesso con un gesto dell'utente. (Conteggio attivo dalla Fase 2.)</p>

      <h2 class="mt-3">Gli stati</h2>
      <p>L'interfaccia mostra sempre lo stato reale, mai un valore fisso:</p>
      <ul>
        <li><strong>Fermo (still):</strong> per 10 secondi l'accelerazione mostra solo micro-movimenti e la posizione non cambia oltre l'errore GPS. I delta passi e scalini sono zero.</li>
        <li><strong>A piedi (walking):</strong> sequenza di passi coerenti.</li>
        <li><strong>Scale (stairs):</strong> pattern di salita/discesa rilevato da accelerometro e, se disponibile, barometro. C'è anche il pulsante manuale "Sto facendo le scale".</li>
        <li><strong>In veicolo (vehicle):</strong> la velocità GPS resta sopra 25 km/h per 10 secondi consecutivi. Il conteggio passi è sospeso e il tratto è marcato a parte (grigio sulla mappa).</li>
        <li><strong>In pausa (paused_gap):</strong> a schermo spento il browser sospende sensori e GPS; l'app segna il buco nei dati senza stimare passi mancanti.</li>
      </ul>

      <h2 class="mt-3">La regola dei 25 km/h per 10 secondi</h2>
      <p>La vecchia soglia di 6–8 km/h è stata eliminata perché scattava anche con camminata veloce o corsa. Ora lo stato passa a "in veicolo" solo sopra 25 km/h per 10 secondi consecutivi (parametri modificabili dal webmaster). Il tragitto in veicolo è scorporato da passi, chilometri a piedi e calorie.</p>

      <h2 class="mt-3">Mappa del giorno</h2>
      <p>Allo stop o alla chiusura notturna, l'app genera un'immagine PNG (circa 800×600) con il tracciato a piedi in verde e i tratti in veicolo in grigio tratteggiato, su fondo blu notte. Non scarica tile di mappe: funziona offline e rispetta le licenze di Google e OpenStreetMap. Se non c'è un tracciato, la scheda mostra "Nessun percorso registrato". (Fase 5.)</p>

      <h2 class="mt-3">Calorie, acqua e alimenti</h2>
      <p>Le calorie camminata usano la formula MET × peso × ore, con MET scelto da velocità e ritmo (circa 2 lenta, 4 sostenuta, 7–8 scale) e fattore di correzione per la variante motoria. Il fabbisogno giornaliero usa il metabolismo basale Mifflin-St Jeor. L'acqua ha un obiettivo adattato a peso e attività (~35 ml/kg). La pagina Alimenti (Fase 6) offre tabelle CREA e Open Food Facts, con dicitura fissa: "informazioni indicative, non sono un piano alimentare".</p>

      <h2 class="mt-3">Certificati</h2>
      <p>A obiettivo settimanale raggiunto viene generato un attestato condivisibile e stampabile, con livelli bronzo, argento e oro. È emesso solo se i sensori sono verificati e la modalità demo è spenta: non è un documento ufficiale. (Fase 6.)</p>

      <h2 class="mt-3">Profilo, registrazione e privacy</h2>
      <p>Il profilo (dati biometrici, calibrazione, avatar, skin) è salvato solo sul dispositivo. La registrazione (Fase 7, per ora disattivata) avviene con account Google e codice OTP inviato a mano dal webmaster: l'email Google resta sul server solo per la verifica e viene cancellata a verifica conclusa o scaduta. Le statistiche verso il server sono anonime e aggregate per installazione.</p>

      <p class="text-muted mt-3" style="font-size:var(--fs-xs)">Questo testo iniziale è scritto dal code agent; il webmaster potrà modificarlo dalla sua console (Fase 7).</p>
    </article>
  </section>`;
}

function bindPageEvents(name) {
  if (name === "home") bindHome();
  else if (name === "profilo") bindProfilo();
}

function bindHome() {
  const saluto = document.getElementById("saluto");
  if (saluto) {
    const h = new Date().getHours();
    saluto.textContent = h < 12 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera";
  }
  document.getElementById("btnWater")?.addEventListener("click", async () => {
    await addWater(200);
    toast("Bicchiere aggiunto (+200 ml)");
  });
  document.getElementById("btnStart")?.addEventListener("click", async () => {
    const ok = await requestMotionPermission();
    if (!ok) { toast("Permesso sensori non concesso"); return; }
    if (state.sessionActive) {
      stopSensors();
      toast("Sessione fermata");
      const btn = document.getElementById("btnStart");
      btn.innerHTML = `${ICONS.play} Buongiorno, inizia`;
    } else {
      await startSensors();
      toast("Sessione avviata. Conteggio passi attivo dalla Fase 2.");
      const btn = document.getElementById("btnStart");
      btn.innerHTML = `${ICONS.stop} Ferma`;
    }
  });
}

function bindProfilo() {
  const form = document.getElementById("profileForm");
  document.querySelectorAll("[data-modalita]").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll("[data-modalita]").forEach((x) => x.setAttribute("aria-pressed", "false"));
      b.setAttribute("aria-pressed", "true");
    });
  });
  document.querySelectorAll("[data-avatar]").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll("[data-avatar]").forEach((x) => x.setAttribute("aria-pressed", "false"));
      b.setAttribute("aria-pressed", "true");
    });
  });
  document.querySelectorAll("[data-skin]").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll("[data-skin]").forEach((x) => x.setAttribute("aria-pressed", "false"));
      b.setAttribute("aria-pressed", "true");
      const id = b.dataset.skin;
      applySkin(id, state.profile.skin_custom_ref);
      document.getElementById("customSkinField").hidden = id !== "personalizzata";
    });
  });
  document.getElementById("f-foto")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    resizeImg(f, 256).then((dataURL) => {
      state.profile = { ...state.profile, avatar_tipo: "foto", avatar_ref: dataURL };
      toast("Foto caricata (salva per confermare)");
    });
  });
  document.getElementById("f-skinimg")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    resizeImg(f, 1200).then((dataURL) => {
      state.profile = { ...state.profile, skin_custom_ref: dataURL };
      applySkin("personalizzata", dataURL);
      toast("Sfondo personalizzato impostato");
    });
  });

  form?.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const fd = new FormData(form);
    const nome = (fd.get("nome") || "").toString().trim();
    if (!nome) { toast("Inserisci un nome visualizzato"); return; }
    const modalita = document.querySelector("[data-modalita][aria-pressed='true']")?.dataset.modalita || "standard";
    const avatarBtn = document.querySelector("[data-avatar][aria-pressed='true']");
    const avatar_tipo = avatarBtn?.dataset.avatar === "initials" ? "initials"
                      : avatarBtn ? "avatar" : state.profile.avatar_tipo;
    const avatar_ref = avatar_tipo === "avatar" ? avatarBtn.dataset.avatar : state.profile.avatar_ref;
    const skin_id = document.querySelector("[data-skin][aria-pressed='true']")?.dataset.skin || state.profile.skin_id;

    await updateProfile({
      nome,
      eta: numOr(fd.get("eta")),
      sesso: fd.get("sesso") || "",
      altezza_cm: numOr(fd.get("altezza_cm")),
      peso_kg: numOr(fd.get("peso_kg")),
      zona: fd.get("zona") || "",
      modalita,
      passo_cm: numOr(fd.get("passo_cm")),
      sensibilita_acc: numOr(fd.get("sensibilita_acc")),
      alzata_scalino_cm: numOr(fd.get("alzata_scalino_cm")),
      fattore_sforzo: numOr(fd.get("fattore_sforzo")),
      obiettivi: {
        passi: numOr(fd.get("ob-passi")) || 8000,
        kcal: numOr(fd.get("ob-kcal")) || 400,
        acqua_ml: numOr(fd.get("ob-acqua")) || 2000,
      },
      avatar_tipo,
      avatar_ref,
      skin_id,
      skin_custom_ref: state.profile.skin_custom_ref,
      animazioni_attive: document.getElementById("f-anim").checked,
    });
    applySkin(skin_id, state.profile.skin_custom_ref);
    applyAnimations(document.getElementById("f-anim").checked);
    toast("Profilo salvato");
  });
}

function escapeAttr(s) { return String(s||"").replace(/"/g, "&quot;").replace(/</g,"&lt;"); }
function numOr(v) { const n = parseFloat(v); return isNaN(n) ? null : n; }

function resizeImg(file, max) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
