# RidePack

A mobile-first Progressive Web App (PWA) for bike and road-trip groups traveling together as a convoy across different vehicles (bikes, cars, SUVs).

## Features

- **Live Convoy Map:** Interactive Leaflet + OpenStreetMap view showing route polyline, Start/End pins, active group-stop waypoint, animated color-coded vehicles, live ETA/distance remaining pill, stopped-vehicle alert banners, and a 3-snap-point draggable bottom sheet (`MIN` / `LIST` / `FEED`) with quick-pings, pack chat, and timeline.
- **Trip Setup & QR Invite:** 2-step host flow with route autocomplete, highway presets, traveler/vehicle steppers, vehicle type chips, sticky CTA, and an invite modal with a 6-character join code, scannable QR code, and WhatsApp/Messages sharing.
- **Smart Pit Stops & Stays:** Filterable by Petrol Bunks, Rest Areas, Places to Visit, and Hotels & Motels; auto-filtered by group size with smart sorting (`Highest Rated` for stays, `Nearest Along Route` for stops) and one-tap **Set as Group Stop**.
- **Group Expense Splitter:** Splitwise-style tracker with Equal, Custom, and **By Vehicle** splitting, net balance summary card, and simplified **Settle Up** transfers with **Mark Paid / Undo**.
- **Crew & Vehicle Status:** Grouped vehicle cards with fuel range, driver/passenger list, GPS sync time, low-battery warnings (`≤ 20%`), one-tap Call / Locate / Share Live actions, **Night Ride / Auto Sunset** dark mode, and an **Offline-First Dead-Zone** simulator with auto-sync queue.

## Run Locally

```bash
npm install
npm run dev
```

On Windows PowerShell (if script execution policy blocks `npm`), use `npm.cmd`:

```powershell
npm.cmd install
npm.cmd run dev
```

## Production Build & Deploy

```bash
npm run build
```

The installable PWA bundle (including `manifest.json`, `sw.js`, and app icons) is output to `dist/`. Deploy `dist/` to **Netlify**, **Vercel**, or **Cloudflare Pages** over HTTPS so users can install it on Android (Chrome → Install app) and iPhone (Safari → Share → Add to Home Screen).

## Tech Stack

- React 19 + TypeScript + Vite 6
- Tailwind CSS v4
- Leaflet + OpenStreetMap
- Lucide Icons + `qrcode`
