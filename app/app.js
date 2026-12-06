/* ============================================================================
   Contapassi PWA — App bootstrap (Fase 7)
   ========================================================================== */
import { initStore, state, subscribe } from "./store.js";
import { initDrawer, hideSplash, bindLiveUI, toast, ICONS, drawerAvatarHTML } from "./ui.js";
import { renderPage } from "./pages.js";

const NAV = [
  { id: "home", label: "Home", icon: "home" },
  { id: "mappa", label: "Percorso e mappa", icon: "map" },
  { id: "profilo", label: "Profilo e personalizzazione", icon: "user" },
  { id: "giornaliero", label: "Giornaliero e record", icon: "calendar" },
  { id: "benessere", label: "Benessere", icon: "heart" },
  { id: "alimenti", label: "Alimenti", icon: "food" },
  { id: "certificati", label: "Certificati", icon: "award" },
  { id: "contatti", label: "Contatti", icon: "phone" },
  { id: "manuale", label: "Manuale", icon: "book" },
  { id: "faq", label: "Domande frequenti", icon: "question" },
  { id: "webmaster", label: "Pannello webmaster", icon: "settings", lock: true },
];

function buildDrawer() {
  const nav = document.getElementById("drawerNav");
  nav.innerHTML = NAV.map((n) => `<li><button type="button" data-page="${n.id}" aria-current="false">${ICONS[n.icon] || ICONS.info}<span>${n.label}</span>${n.lock ? `<span class="lock">${ICONS.lock} Fase 7</span>` : ""}</button></li>`).join("");
  nav.querySelectorAll("[data-page]").forEach((b) => b.addEventListener("click", () => { go(b.dataset.page); closeDrawer(); }));
}
function closeDrawer() { document.getElementById("drawer")?.classList.remove("open"); document.getElementById("drawerScrim")?.classList.remove("open"); }

function currentRoute() {
  const m = location.hash.match(/p=([a-z]+)/i);
  const name = m ? m[1] : (new URLSearchParams(location.search).get("p") || "home");
  return NAV.some((n) => n.id === name) || ["registrazione", "setup"].includes(name) ? name : "home";
}
export function go(name) {
  if (!NAV.some((n) => n.id === name) && !["registrazione", "setup"].includes(name)) name = "home";
  history.replaceState(null, "", `#p=${name}`);
  renderPage(name);
}

function bindDrawerHead() {
  const update = () => {
    const p = state.profile; const head = document.getElementById("drawerHead"); if (!head) return;
    head.innerHTML = `${drawerAvatarHTML(p)}<div><div class="drawer__name" data-user-name>${p?.nome || "Ospite"}</div><div class="drawer__sub">${p?.modalita === "motoria" ? "Variante motoria" : "Modalità standard"}</div></div><button id="drawerClose" class="drawer__close" aria-label="Chiudi menu">${ICONS.close}</button>`;
    document.getElementById("drawerClose")?.addEventListener("click", closeDrawer);
  };
  subscribe(update); update();
}

async function maybeOnboard() {
  if (state.profile && state.profile.nome) return;
  const backdrop = document.getElementById("onboard"); if (!backdrop) return;
  backdrop.classList.add("open"); backdrop.hidden = false;
  const form = document.getElementById("onboardForm");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault(); const nome = (new FormData(form).get("nome") || "").toString().trim(); if (!nome) return;
    const { updateProfile } = await import("./store.js"); await updateProfile({ nome });
    backdrop.classList.remove("open"); backdrop.hidden = true; go("home"); toast(`Benvenuto, ${nome}!`);
  });
}

async function registerSW() {
  if (!("serviceWorker" in navigator)) return;
  try { const reg = await navigator.serviceWorker.register("./sw.js", { scope: "./" });
    reg.addEventListener("updatefound", () => { const nw = reg.installing; if (!nw) return; nw.addEventListener("statechange", () => { if (nw.state === "installed" && navigator.serviceWorker.controller) nw.postMessage("SKIP_WAITING"); }); });
  } catch (e) { console.warn("SW:", e); }
}

function setupInstallPrompt() {
  let deferred = null; const btn = document.getElementById("installBtn");
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; if (btn) { btn.hidden = false; btn.textContent = "Installa l'app"; } });
  btn?.addEventListener("click", async () => { if (!deferred) { toast("Menu browser → Aggiungi alla home"); return; } deferred.prompt(); const { outcome } = await deferred.userChoice; if (outcome === "accepted") toast("Installazione avviata"); deferred = null; btn.hidden = true; });
  window.addEventListener("appinstalled", () => { if (btn) btn.hidden = true; });
}

async function boot() {
  await initStore(); buildDrawer(); bindDrawerHead(); initDrawer(); bindLiveUI(); setupInstallPrompt(); hideSplash();
  go(currentRoute()); window.addEventListener("hashchange", () => go(currentRoute()));
  await maybeOnboard(); registerSW();
}

document.addEventListener("DOMContentLoaded", boot);
