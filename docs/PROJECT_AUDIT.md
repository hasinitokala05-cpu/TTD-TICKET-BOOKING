# DarshanEase — Project Audit & Architecture Report

## 1. Existing Workspace Inspection
Prior to transformation, `e:\TTD BOOKING` contained no existing source files. All original reference work consisted of the two uploaded standalone HTML prototypes, now safely backed up in `backup/`:

| File | Size | SHA / Role |
|---|---|---|
| `backup/darshanease-v1-fast-mp3.html` | 658,077 bytes | Version 1 — fast seven-door intro + embedded MP3 devotional chant (474,103 bytes extracted to `frontend/public/audio/darshan-chant-original.mp3`) |
| `backup/darshanease-v2-cinematic-drone.html` | 25,771 bytes | Version 2 — slower dramatic seven-door intro + Web Audio synthesized tanpura drone + YouTube reference link |

> Original assets were **not deleted**. The embedded MP3 from V1 was extracted verbatim into `frontend/public/audio/darshan-chant-original.mp3`.

---

## 2. Feature Comparison: Version 1 vs Version 2

| Aspect | Version 1 (`v1-fast-mp3`) | Version 2 (`v2-cinematic-drone`) | Selected Strategy for New App |
|---|---|---|---|
| **Font / QR loading** | Async `media="print"` + `defer` | Synchronous `<link>` and `<script>` | Bundled npm packages (`qrcode.react`, `jspdf`, `framer-motion`) + async Google Fonts (`Cinzel`, `Mukta`) |
| **Door Canvas Texture** | `690×570`, JPEG quality `0.82`, CSS var `--door` | `1380×1140`, JPEG quality `0.92`, inline leaf bg | Upgrade to procedural **high-DPI HTML5 Canvas carved South Indian gold/silver/wood door textures** per stage (stone, wood, silver, Bangaru Vakili gold with Dashavatara panels + Jaya/Vijaya guardians) |
| **Seven-Door Sizing** | Full-bleed `min(100vw,112vh,1200px)`, thin `3vw` pillars | Framed `min(82vw,62vh,600px)`, wide `9vw` pillars | Responsive full-viewport cinematic depth with ornate carved pillars, realistic lighting/shadows, and camera zoom |
| **Door Opening Speed** | `0.55s` leaf / `500ms+200ms` timers (very fast, almost abrupt) | `1.8s` leaf / `1700ms+500ms` timers (dramatic, slower) | Balanced **~1.1s per door** with Framer Motion 3D `rotateY`, zoom-through depth, non-blocking `Skip Intro` & `Replay` controls |
| **Audio** | Embedded 474KB base64 MP3 chant (`loop=true`), drone disabled | Synthesized Web Audio tanpura drone (`[207,277,277,138]`) + bells (`[660,1320,1760]`), YouTube link | **All three**: extracted real MP3 chant (`/audio/darshan-chant-original.mp3`), Web Audio temple bell chimes & optional tanpura drone, plus Web Speech / audio narration player for temple history |
| **Intro Controls** | Hides all buttons except `Start`/`Enter` | Shows `Start`, `Skip`, `Replay`, `Sound On/Off`, `Add Song`, `Play/Pause`, `YouTube`, `Add Photo` | Clean, unobtrusive bottom HUD with `Start Darshan`, `Skip Intro`, `Replay`, `Sound On/Off`, and `Play/Pause Chant` |
| **Deity Reveal** | `scale(1.4)` SVG fallback + upload override via IndexedDB | `scale(1.18)` SVG fallback + upload override | Authentic Lord Venkateswara imagery (with graceful illustrated SVG fallback if offline) + golden aura, flower petals & bell crescendo |
| **Temple Catalog** | 17 Tirupati-region temples (SVG art, static array) | Same 17 temples (SVG art, static array) | All 17 temples preserved in PostgreSQL/Prisma seed with verified descriptions, architecture, festivals, deity details, Google Maps links, official booking links, and honest booking-availability labelling |
| **Auth** | Client-only hardcoded OTP, no session security | Same | Firebase Email/Password registration and login without an email-verification gate, password reset, persistent browser sessions, Firebase Admin ID-token verification on protected profile/booking APIs, and no mock OTP fallback |
| **Booking & Payment** | `localStorage`-only, client-side `left()` hash, no locking | Same | MongoDB-backed DarshanEase seat counts with transactional booking/cancellation, per-user idempotency, verified Firebase ownership, and no collected payment |
| **Digital Confirmation** | `QRCode.js` + Claude-only download stub | Same | QR-verified DarshanEase booking reference, devotee details, PDF/print, and explicit notice that the confirmation is not a temple-issued ticket or proof of official availability |

---

## 3. Reusable Assets & Logic Preserved
- **Seven sacred door stages**: `Mahadwaram`, `Krishnadevaraya Mandapam`, `Dhvajasthambha Mandapam`, `Vendi Vakili`, `Vimana Pradakshinam`, `Tirumamani Mandapam`, `Bangaru Vakili`.
- **Dashavatara carving iconography**: Matsya, Kurma, Varaha, Narasimha, Vamana, Parashurama, Rama, Balarama, Krishna, Kalki + Jaya/Vijaya Dvarapalakas.
- **Procedural brass/gold door motif generator** (`mkdoor` lotus, Kalasham, studded panel geometry).
- **Web Audio temple bell synthesizer** (`660Hz`, `1320Hz`, `1760Hz` harmonics) and tanpura drone (`207Hz`, `277Hz`, `138Hz`).
- **Original extracted MP3 devotional chant** (`474 KB`).
- **Maroon & gold sacred palette** (`#5a0f1c`, `#d4ac55`, `#f8efd9`, `#140a0b`) with `Cinzel` and `Mukta` typography.
- **Complete 17 Tirupati-region temples list**.

---

## 4. Target Architecture

```
e:\TTD BOOKING\
├── backup/                         # Unmodified original HTML v1 & v2
├── docs/                           # Audit, API docs, checklist, test results
├── docker-compose.yml              # PostgreSQL 16 service for local/prod use
├── backend/                        # Node.js + Express + TypeScript + Prisma
│   ├── prisma/
│   │   ├── schema.prisma           # PostgreSQL schema (12 relational models)
│   │   └── seed.ts                 # Idempotent seed for 17 Tirupati temples, slots, categories
│   ├── src/
│   │   ├── config/env.ts           # Typed environment and authentication configuration
│   │   ├── lib/                    # Prisma client + safe JSON/fallback store if PG offline
│   │   ├── middleware/             # Auth guard, error handler, validation, rate limit
│   │   ├── routes/                 # auth, users, temples, slots, bookings, payments, tickets, qr
│   │   ├── services/               # otpService, bookingService, ticketService
│   │   └── index.ts                # Express bootstrap
│   └── .env.example
└── frontend/                       # React + TypeScript + Vite + Tailwind + Framer Motion
    ├── public/audio/               # Extracted darshan-chant-original.mp3
    ├── src/
    │   ├── components/             # SevenDoorIntro, Navbar, TempleCard, AudioPlayer, QRModal, etc.
    │   ├── context/                # AuthContext, ToastContext
    │   ├── data/                   # Shared fallback SVG generators & constants
    │   ├── lib/                    # API client, Web Audio engine, PDF ticket generator
    │   ├── pages/                  # Auth, Dashboard, TempleDetail, Booking, Ticket, MyBookings, Profile, VerifyQR
    │   └── types/                  # Shared TS interfaces
    └── .env.example
```

---

## 5. Development Checklist
- [x] Back up original HTML v1 & v2
- [x] Extract embedded MP3 chant asset
- [x] Document audit and feature comparison
- [ ] Gather verified temple descriptions, official booking portals, and authentic Wikimedia Commons image URLs
- [ ] Scaffold & build backend (Prisma + PostgreSQL schema, seed, transactional APIs, OTP, QR verification)
- [ ] Scaffold & build frontend (Seven-door 3D intro, deity reveal, auth, discovery, detail carousel + audio narration, BookMyShow-style booking, PDF QR ticket, bookings dashboard, profile)
- [ ] Run backend & frontend, execute end-to-end tests for all 21 prompt flows
- [ ] Audit console errors, API errors, broken images, mobile responsiveness, accessibility
- [ ] Write complete setup documentation, API docs, test report & external integration status
