# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

RYD is a carpooling mobile app for El Salvador's university community (UES). Drivers publish trips; passengers search and reserve seats. Only `@ues.edu.sv` institutional emails are allowed.

## Commands

### Frontend (root)
```bash
npm run dev          # Start Vite dev server on :5173 (proxies /api → :3000)
npm run build        # Build to dist/
npm run cap:build    # Build + sync to Android (vite build && npx cap sync android)
npm run cap:android  # Open Android Studio
```

### Backend
```bash
cd backend
npm run dev    # Start with nodemon on :3000
npm start      # Start without hot-reload
```

### Environment
Copy `backend/.env.example` to `backend/.env`. CouchDB must be running locally on `:5984`. The backend auto-creates all 11 CouchDB databases and seeds config on startup.

## Architecture

### Frontend (`src/`)
Single-page React app with no router library. Navigation is a `useState` in `src/app.jsx` that renders screens via `ScreenRouter`. Screens live in `src/screens/`. The active screen ID is passed down as `screenId`; screens call `onNext(screenId)` to navigate.

**Session persistence:** JWT stored in `localStorage` as `ryd_token`; user object as `ryd_usuario`. On load, App checks localStorage to decide whether to start at `'role'` (unauthenticated) or `'home'`.

**Design tokens:** `src/tokens.jsx` exports `TOKENS_A` (Midnight dark theme, currently active) and `TOKENS_B` (Aurora light theme). Tokens are passed as `tokens` prop to every screen. CSS custom properties are set globally in `src/index.css`.

**Mock data:** `src/data.jsx` contains `MOCK_TRIPS` and `MOCK_CHAT` used by prototype screens while backend integration is in progress.

**Map:** `src/map.jsx` wraps Leaflet. Capacitor Geolocation plugin (`@capacitor/geolocation`) is used for GPS.

**Build target:** Capacitor wraps the Vite build as an Android app (`capacitor.config.json`, `appId: com.ryd.app`). Vite config sets `base: './'` for Capacitor compatibility.

### Backend (`backend/`)
Express REST API with four route modules:

| Mount | File | Handles |
|-------|------|---------|
| `/api/auth` | `routes/auth.js` | Register, login, `/yo` token check |
| `/api/perfil` | `routes/perfil.js` | Profile updates, photo/DUI/license upload via Cloudinary |
| `/api/viajes` | `routes/viajes.js` | Trip CRUD, seat reservation, trip state transitions |
| `/api` | `routes/operaciones.js` | Stop requests, chat, GPS tracking, payments, ratings, offline sync |

**Auth middleware** (`middleware/auth.js`): `autenticar` validates JWT and attaches `req.usuario`. `requerirRol(...roles)` gates by `tipo_usuario`. `conductorVerificado` additionally checks that license and vehicle are both verified before a driver can publish trips.

**Fare calculation** (`services/fare.js`): Reads live fuel price and vehicle multipliers from `ryd-configuracion` in CouchDB. Result is frozen into a `fare_snapshot` on the trip document — never recalculated after creation.

**Image uploads** (`services/cloudinary.js`): Multer + `multer-storage-cloudinary`. Images are uploaded to Cloudinary; only the URL is stored in CouchDB.

### Database (CouchDB via `nano`)
`backend/db/couchdb.js` initializes all databases on startup and exports a `db` object with named accessors.

**11 databases and their `_id` prefixes:**
- `ryd-configuracion` — `config:*` (fare rates, car types, app settings)
- `ryd-usuarios` — `user:uuid`
- `ryd-conductores` — `driver:uuid` (created alongside user when `tipo_usuario = "conductor"`)
- `ryd-vehiculos` — `veh:PLACA`
- `ryd-viajes` — `trip:uuid` (states: `programado` → `en_curso` → `completado`/`cancelado`)
- `ryd-reservaciones` — `reservation:uuid`
- `ryd-paradas` — `stopreq:uuid` (in-trip stop requests; states: `pendiente`/`aprobada`/`rechazada`)
- `ryd-pagos` — `pay:uuid`
- `ryd-valoracion` — `rev:uuid`
- `ryd-chat` — `msg:uuid` (group chat per trip)
- `ryd-seguimiento` — `tracking:trip_id` (one doc per active trip, updated in-place for GPS; clients subscribe to CouchDB `_changes` feed instead of polling)

All documents carry a `type` field matching the collection concept (e.g., `"type": "viaje"`).

## Key Business Rules

- A user is either `conductor` or `pasajero` — roles cannot be combined or changed.
- Drivers cannot publish trips until both `licencia.verificada` and `vehiculo.verificado` are `true`.
- New accounts start in `estado: "pendiente"` until profile is completed; only `activo` accounts can authenticate past the token check.
- Fare formula: `tarifa_por_pasajero = (precio_litro / rendimiento_kpl) × multiplicador × distancia_km / asientos`
- GPS tracking updates the single `ryd-seguimiento` document in place (circular buffer, max 100 positions) — no new documents per GPS ping.
- Chat is group-only per trip; no direct messaging between users.
