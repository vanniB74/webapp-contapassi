/* ============================================================================
   Contapassi PWA — UI helpers
   Drawer burger a cassetto da destra, toast, splash, onboarding,
   rendering di elementi ricorrenti (icone SVG, anelli, barre), binding
   avatar/nome/skin.
   ========================================================================== */
import { state, subscribe } from "./store.js";

/* ---------------- Icone SVG inline ---------------------------------------- */
export const ICONS = {
  burger: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>`,
  home: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>`,
  map: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M9 4l6 2 6-2v14l-6 2-6-2-6 2V6z"/><path d="M9 4v14M15 6v14"/></svg>`,
  user: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/></svg>`,
  calendar: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M8 3v4M16 3v4"/></svg>`,
  heart: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 21s-7-5-9-10c-1.5-3.5 1-7 5-7 2 0 3 1 4 2 1-1 2-2 4-2 4 0 6.5 3.5 5 7-2 5-9 10-9 10z"/></svg>`,
  food: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 3v8M4 3v5a3 3 0 006 0V3M7 11v10M16 3c-2 0-3 2-3 5s1 4 3 4 3-1 3-4-1-5-3-5zM16 12v9"/></svg>`,
  award: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><circle cx="12" cy="9" r="6"/><path d="M9 14l-2 7 5-3 5 3-2-7"/></svg>`,
  phone: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 4h4l2 5-3 2a14 14 0 005 5l2-3 5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/></svg>`,
  book: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 5a2 2 0 012-2h12v18H6a2 2 0 01-2-2z"/><path d="M8 3v18"/></svg>`,
  question: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.5 9a2.5 2.5 0 015 0c0 2-2.5 2-2.5 4M12 17h.01"/></svg>`,
  settings: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 00-.1-1l2-1.5-2-3.5-2.4 1a7 7 0 00-1.7-1l-.4-2.5H9.6L9.2 3a7 7 0 00-1.7 1l-2.4-1-2 3.5L5.1 11a7 7 0 000 2l-2 1.5 2 3.5 2.4-1a7 7 0 001.7 1l.4 2.5h4.8l.4-2.5a7 7 0 001.7-1l2.4 1 2-3.5-2-1.5a7 7 0 00.1-1z"/></svg>`,
  water: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3s6 7 6 11a6 6 0 01-12 0c0-4 6-11 6-11z"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>`,
  stop: `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>`,
  stairs: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 20h4v-4h4v-4h4V8h4V4"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></svg>`,
  info: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>`,
  chevronRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>`,
  download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>`,
  bolt: `<svg class="ic" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h6l-1 8 9-12h-6z"/></svg>`,
};

/* ---------------- Toast --------------------------------------------------- */
let toastTimer = null;
export function toast(msg, ms = 2600) {
  let el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), ms);
}

/* ---------------- Splash --------------------------------------------------- */
export function hideSplash() {
  const s = document.getElementById("splash");
  if (s) {
    s.classList.add("hidden");
    setTimeout(() => s.remove(), 400);
  }
}

/* ---------------- Drawer (menu burger) ------------------------------------ */
export function initDrawer() {
  const scrim = document.getElementById("drawerScrim");
  const drawer = document.getElementById("drawer");
  const burgerBtn = document.getElementById("burgerBtn");
  const closeBtn = document.getElementById("drawerClose");

  const open = () => {
    drawer.classList.add("open");
    scrim.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    closeBtn?.focus();
  };
  const close = () => {
    drawer.classList.remove("open");
    scrim.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    burgerBtn?.focus();
  };

  burgerBtn?.addEventListener("click", open);
  closeBtn?.addEventListener("click", close);
  scrim?.addEventListener("click", close);
  // gesto contrario: swipe da sinistra verso destra sullo scrim
  let sx = null;
  scrim?.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
  scrim?.addEventListener("touchend", (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (dx > 40) close();
    sx = null;
  }, { passive: true });
  // tasto indietro del browser / Esc
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

  return { open, close };
}

/* ---------------- Avatar / nome / skin ------------------------------------ */
export function avatarHTML(profile) {
  const tipo = profile?.avatar_tipo || "initials";
  const ref = profile?.avatar_ref || "";
  const nome = profile?.nome || "";
  const initials = (nome || "?").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "?";
  if (tipo === "foto" && ref) {
    return `<img class="hero__avatar" src="${ref}" alt="La tua foto profilo">`;
  }
  if (tipo === "avatar" && ref) {
    return `<img class="hero__avatar" src="assets/img/avatars/${ref}" alt="Avatar">`;
  }
  return `<span class="hero__avatar initials" aria-label="Iniziali">${initials}</span>`;
}

export function drawerAvatarHTML(profile) {
  const tipo = profile?.avatar_tipo || "initials";
  const ref = profile?.avatar_ref || "";
  const nome = profile?.nome || "";
  const initials = (nome || "?").trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "?";
  if (tipo === "foto" && ref) {
    return `<img class="drawer__avatar" src="${ref}" alt="">`;
  }
  if (tipo === "avatar" && ref) {
    return `<img class="drawer__avatar" src="assets/img/avatars/${ref}" alt="">`;
  }
  return `<span class="drawer__avatar initials" aria-label="Iniziali">${initials}</span>`;
}

/** Aggiorna i pezzi di UI che mostrano nome/avatar/stato (subscribe). */
export function bindLiveUI() {
  const update = () => {
    const p = state.profile;
    // nome in drawer
    document.querySelectorAll("[data-user-name]").forEach((el) => {
      el.textContent = p?.nome || (p?.nome === "" ? "— da configurare —" : "Ospite");
    });
    document.querySelectorAll("[data-user-avatar]").forEach((el) => {
      el.outerHTML = drawerAvatarHTML(p);
    });
    // stato sensore
    document.querySelectorAll("[data-sensor-state]").forEach((el) => {
      const s = state.sensorState;
      const label = {
        still: "Fermo", walking: "A piedi", stairs: "Scale",
        vehicle: "In veicolo", paused_gap: "In pausa",
      }[s] || "Fermo";
      el.innerHTML = `<span class="stato-dot ${s}"></span> ${label}`;
    });
    // contatori live
    const set = (sel, val) => { const e = document.querySelector(sel); if (e) e.textContent = val; };
    set("[data-live-passi]", state.live.passi.toLocaleString("it-IT"));
    set("[data-live-scalini]", state.live.scalini);
    set("[data-live-distanza]", (state.live.distanza_m / 1000).toFixed(2));
    set("[data-live-kcal]", Math.round(state.live.kcal));
    set("[data-live-acqua]", Math.round(state.live.acqua_ml));
  };
  subscribe(update);
  update();
}

/* ---------------- Helper rendering ---------------------------------------- */
export function progress(value, goal, cls = "") {
  const pct = goal > 0 ? Math.min(100, Math.round((value / goal) * 100)) : 0;
  return `<div class="progress ${cls}"><span style="width:${pct}%"></span></div>`;
}

export function ring(value, goal, label = "Passi") {
  const pct = goal > 0 ? Math.min(100, Math.round((value / goal) * 100)) : 0;
  return `<div class="ring" style="--p:${pct}" role="img" aria-label="${label}: ${value} su ${goal}">
    <div class="ring__inner">
      <div class="big">${value.toLocaleString("it-IT")}</div>
      <div class="sm">/ ${goal.toLocaleString("it-IT")} ${label}</div>
    </div>
  </div>`;
}

/** Placeholder onesto per le pagine delle fasi successive. */
export function pageComingSoon(titolo, fase, descrizione, ic = "info") {
  return `
  <section class="page" id="page-${titolo.toLowerCase()}">
    <header class="app-topbar">
      <div class="row" style="gap:var(--sp-2)">
        <span class="app-topbar__logo static" style="background-image:var(--logo-static);background-size:cover"></span>
        <h1 class="app-topbar__title">${titolo}</h1>
      </div>
      <button id="burgerBtn" class="burger" aria-label="Apri menu" aria-controls="drawer" aria-expanded="false">${ICONS.burger}</button>
    </header>
    <div class="placeholder mt-4">
      ${ICONS[ic] || ICONS.info}
      <h2>${titolo}</h2>
      <p>${descrizione}</p>
      <span class="pill">Disponibile nella ${fase}</span>
    </div>
  </section>`;
}
