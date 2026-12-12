# 🍄 Mushroom Chamber Monitor

Web system for monitoring and controlling an ESP32 mushroom growing chamber
(SHT31 temperature/humidity, SCD40 CO₂, HC-SR04 water tank, pump + fan relays).

```
┌──────────────┐  POST /device/telemetry   ┌──────────────────┐   REST + token   ┌──────────────────┐
│ ESP32        │ ────────────────────────▶ │ backend/         │ ◀─────────────── │ frontend/        │
│ firmware/    │ ◀──────────────────────── │ AdonisJS 7 API   │ ───────────────▶ │ Vue 3 dashboard  │
│ (controls    │   { commands: [...] }     │ SQLite (Lucid)   │                  │ (Vite, Pinia,    │
│  pump & fan) │                           └──────────────────┘                  │  Chart.js)       │
└──────────────┘                                                                 └──────────────────┘
```

### Demo chamber (no hardware needed)

In development the backend runs a **simulated chamber** ("Demo Chamber (simulated)") that behaves
like the real firmware: readings drift realistically, and the mode, fan and pump buttons work.
The dashboard opens on whichever chamber is online, and you switch chambers with the drop-down.
Turn it off with `CHAMBER_SIMULATOR=false` in `backend/.env`. The code is in
`backend/app/services/chamber_simulator.ts`.

### Modes (dashboard)

| Mode   | What happens |
|--------|--------------|
| OFF    | Fan and pump off. |
| AUTO   | Firmware controls the fan (temp/CO₂) and the pump (humidity, 1 s pulses, 60 s rest). |
| MANUAL | Fan ON/OFF and Pump ON/OFF buttons. Pump stops by itself after 5 s and stays locked while water < 30 %. Manual ends after 10 min without a press (back to AUTO if it was AUTO before, otherwise OFF). |

Serial / web commands: `mode off|auto|manual`, `fan on|off`, `pump on|off` (manual only),
plus the original `arm`/`disarm` (= `mode auto`/`mode off`), `time HH:MM`, `empty`, `full`, `resetwater`, `t`/`h`/`d <ref>`, `r`, `status`.
Commands not picked up within 30 s (chamber offline) are dropped, so a button pressed while the
chamber was offline never fires later.

**The ESP32 keeps making every control decision**, using its own thresholds and safety locks.
The web system only does three things: it **records** telemetry, **shows** it, and **queues commands**.
Each queued command is a normal Serial Monitor command such as `mode manual`, `fan on`, `time 08:00` or
`t 27.0`. The ESP32 collects queued commands on its next POST and runs them through the existing
`handleCommand()`. If the server goes down, the chamber keeps running exactly as before.

## Folder layout

```
backend/    AdonisJS 7 API (TypeScript, Lucid ORM, SQLite)
frontend/   Vue 3 + TypeScript + Vite + Pinia + vue-router + Chart.js
firmware/   Your original sketch + cloud_link.h (Wi-Fi/HTTP add-on)
```

## Requirements

- **Node.js 24+** (AdonisJS 7 requires it; `.nvmrc` pins 24)
- Arduino IDE / PlatformIO with the ESP32 core, plus the **ArduinoJson (v7)** library

## Quick start (Windows)

Double-click **`start.cmd`**. It installs anything missing, creates `.env` + `APP_KEY`, sets up the
database, starts both servers and opens http://localhost:5173.

## 1. Backend (manual)

```bash
cd backend
npm install
copy .env.example .env
node ace generate:key
node ace migration:run
node ace db:seed              # admin user + "Chamber 1" + 6h of fake readings
npm run dev                   # http://localhost:3333
```

No login: the dashboard opens directly. Seeded device key: `dev-chamber-key-change-me`.

> ⚠️ With no login, anyone who can reach port 3333 on your network can view and control the chamber.
> To bring login back, add `.use(middleware.auth())` to the dashboard route group in `backend/start/routes.ts`.

`HOST=0.0.0.0` in `.env` lets the ESP32 reach the API over your LAN.
On Windows, allow Node through the firewall on port 3333.

## 2. Frontend (manual)

```bash
cd frontend
npm install
npm run dev                   # http://localhost:5173  (proxies /api → :3333)
```

## 3. Firmware

1. Open `firmware/mushroom_chamber/mushroom_chamber.ino`.
2. Copy `secrets.example.h` → `secrets.h`, then fill in Wi-Fi, your PC's **LAN IP**
   (not `localhost`) and the device key from the Devices page.
3. Install **ArduinoJson** from Library Manager, then flash.

The sketch has only three changes: `#include "cloud_link.h"`, `cloudSetup()` at the end of
`setup()`, and `cloudLoop()` in `loop()`. `cloudLoop()` never posts while the pump is running,
so a slow network can't stretch the 1-second pump pulse.

## API

| Method | Path (prefix `/api/v1`)            | Auth           | Purpose                                 |
|--------|------------------------------------|----------------|-----------------------------------------|
| POST   | `/auth/login`                      | –              | Returns `{ token, user }`               |
| POST   | `/auth/signup`                     | –              | Create a user                           |
| GET    | `/account/profile`                 | –              | Current user                            |
| POST   | `/device/telemetry`                | `X-Device-Key` | ESP32 → readings; returns `{commands}`  |
| GET    | `/chamber/config`                  | –              | Thresholds (mirrors firmware constants) |
| GET    | `/devices`                         | –              | Devices + latest reading + online flag  |
| POST   | `/devices`                         | –              | Register device, returns key **once**   |
| DELETE | `/devices/:id`                     | –              | Remove device and its data              |
| GET    | `/devices/:id/readings?hours=24`   | –              | History for charts                      |
| GET    | `/devices/:id/readings/latest`     | –              | Latest snapshot                         |
| GET    | `/devices/:id/commands`            | –              | Command log                             |
| POST   | `/devices/:id/commands`            | –              | Queue `{ command: "arm" }`              |

Commands are checked against a whitelist (`backend/app/validators/chamber.ts`) that matches what
`handleCommand()` accepts.

Telemetry body (posted every 2 s):

```json
{ "mode": "auto", "temperature": 27.1, "humidity": 88.4, "co2": 900, "waterDistance": 8.2, "waterLevel": 64,
  "armed": true, "waterSafe": true, "pumpOn": false, "fanOn": false, "isDay": true }
```

Sensor fields may be `null` (the firmware's NAN / WAIT/ERR).

## Keeping thresholds in sync

The thresholds live in **two places**:
- `firmware/.../mushroom_chamber.ino`, which is what actually controls the chamber
- `backend/config/chamber.ts`, used only for dashboard colours and chart lines

If you change one, change the other.

## Next steps (not in the skeleton yet)

- Downsample history (e.g. 1-minute averages) and add a retention job. At one POST every 5 s,
  that's about 17k rows per day per chamber, and the history endpoint caps at 5,000 rows.
- Push thresholds from the web UI to the ESP32 (they're `const` in the firmware today).
- Real-time updates (SSE/WebSocket) instead of 3-second polling.
- Alerts for offline device, low water, or CO₂ that stays high.
- NTP time sync on the ESP32 to replace the manual `time HH:MM` clock.
- HTTPS and per-device key rotation before any internet-facing deployment.
- Switch SQLite → PostgreSQL in `backend/config/database.ts` for production.
