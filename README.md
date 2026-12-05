# Contapassi — Web App installabile (PWA)

Contapassi veritiero: passi, scalini, calorie e percorso reali, con privacy sul dispositivo.
Mobile-first, in italiano, installabile sul cellulare (PWA).

## Stato del progetto — Fase 1

Questa è la **Fase 1** di un progetto a più fasi (vedi `docs/comando.md`).
La Fase 1 realizza:

- Struttura PWA (manifest + service worker, installabile e offline)
- Design token e 6 skin (base, chiara, contrasto alto, tema oro, tema arancione, personalizzata)
- Logo animato (`assets/img/logo.gif`) con fallback statico a animazioni disattivate
- Immagine hero (`assets/img/hero-800.webp`) con gradiente per contrasto ≥4.5:1
- Menu burger a cassetto da destra (10 voci + pannello webmaster riservato)
- Piè di pagina (vuoto fino alla Fase 7)
- Pagina **Profilo (P3)** funzionale: dati biometrici, modalità standard/motoria, calibrazione, obiettivi, avatar, skin, animazioni, informativa privacy — con storage locale IndexedDB (Silo S1)
- Pagina **Home (P1)** shell con hero, logo, contatori live, striscia 7 giorni, totali settimana
- Pagina **Manuale (P9)** con testo iniziale scritto dal code agent
- Generazione `install_uuid` al primo avvio, onboarding del nome

Le altre pagine (P2 mappa, P4 giornaliero, P5 certificati, P7 alimenti, P8 contatti, P10 FAQ, P6 webmaster) sono placeholder onesti che indicano la fase in cui saranno realizzate.

## Struttura

```
contapassi/
├── index.html              # shell dell'app
├── manifest.webmanifest    # PWA manifest
├── sw.js                   # service worker (cache app shell, offline)
├── styles/
│   └── app.css             # design token + 6 skin + componenti
├── app/
│   ├── db.js               # Data Access Layer (IndexedDB: silos S1, S2, S3, S4)
│   ├── store.js            # stato app, profilo, obiettivi, acqua, skin
│   ├── sensors.js          # Sensor Fusion (stub Fase 2: stato still, Wake Lock, paused_gap)
│   ├── ui.js               # drawer, toast, splash, icone, helper rendering
│   ├── pages.js            # P1 Home, P3 Profilo, P9 Manuale + placeholder
│   └── app.js              # bootstrap, routing, registrazione SW
├── assets/img/             # logo, hero, icone PWA, avatar
└── docs/comando.md         # specifica completa (8 fasi)
```

## Esecuzione locale

È una PWA statica: serve i file via HTTP (non file://), così il service worker funziona.

```bash
cd contapassi
python3 -m http.server 8080
# apri http://localhost:8080
```

## Installazione sul cellulare

1. Pubblica la cartella su un hosting HTTPS (Vercel, Netlify, GitHub Pages, ecc.)
2. Apri l'URL sul telefono
3. Menu del browser → **Aggiungi alla schermata Home** (Android) o **Condividi → Aggiungi alla Home** (iOS)
4. L'app si avvia a schermo intero, offline

### Deploy su Vercel (raccomandato)

1. Importa il repository su [vercel.com/new](https://vercel.com/new)
2. Framework: **Other** (nessun build step)
3. Output directory: `.` (radice)
4. Deploy. Vercel serve i file statici su HTTPS automaticamente.

## Regole di integrità (sempre vere)

1. `delta_passi` e `delta_scalini` sono zero quando lo stato è `still`, `vehicle` o `paused_gap`.
2. Distanza a piedi, passi, scalini e calorie escludono ogni tratto in veicolo.
3. Ogni giornata in S3 nasce da una sola consolidazione atomica e idempotente.
4. Nessun dato con `is_demo = true` raggiunge lo storico reale o le statistiche.
5. Nessun segreto nel codice: chiavi API e password stanno solo in variabili d'ambiente del server.
6. Contatti, piè di pagina, manuale e FAQ leggono dalla copia locale (`content_cache`).
7. Se un dato non è disponibile, l'app lo dice e lascia il campo vuoto: non stima e non inventa.

## Roadmap delle fasi

| Fase | Cosa si costruisce | Pagine |
|------|--------------------|--------|
| 1 ✅ | Struttura PWA, design, skin, logo, hero, menu, profilo, storage S1 | P3, P1 |
| 2 | Contapassi (accelerometro), correzione bug da fermo, calibrazione, variante motoria | P3, P1 |
| 3 | GPS, rilevamento veicolo 25 km/h per 10 s, mappa | P2, P1 |
| 4 | Scalini, calorie, fabbisogno | P1 |
| 5 | Riepilogo giornaliero, storico, mappa del giorno, luoghi | P4, P1 |
| 6 | Benessere, alimenti, certificati | P4, P7, P5 |
| 7 | Backend: setup webmaster, login, registrazione Google+OTP, contenuti, statistiche, Guardian | W0, R1, P6, P8, P9, P10 |
| 8 | Dati demo, seeding, test e rifinitura | tutte |

## Privacy

Nome, indirizzo, percorsi, foto e storico restano sul dispositivo (IndexedDB).
Al server andranno solo dati anonimi. La registrazione (Fase 7) è opzionale e per ora disattivata.

Copyright 2026 Giovanni Burdi.
