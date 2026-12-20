# RidePack

A mobile-first Progressive Web App (PWA) & Capacitor Android app for bike and road-trip groups traveling together as a convoy across different vehicles (bikes, cars, SUVs).

## Features

- **Verify-First Login:** Mandatory 2-step sign-in requiring **Phone Number** or **Gmail Account** verification before setting up your rider profile, optional photo upload or emoji avatar, default vehicle, and SOS emergency contact.
- **Live Convoy Map:** Interactive Leaflet + OpenStreetMap view with real-time **Nominatim geocoding + OSRM road routing** for any city/town, **real phone GPS mode** (`watchPosition`) with automatic stop detection (`< 3 km/h` for `> 2 min`), HTML-escaped safe markers, live ETA/distance pill, stopped-vehicle alerts, and a 3-snap-point draggable bottom sheet (`MIN` / `LIST` / `FEED`).
- **Trip Setup & Join by Code:** Fresh 2-step host flow with live dynamic route calculation, traveler/vehicle steppers, QR invite modal with dynamic invite URLs (`/?join=CODE`), WhatsApp/SMS share, and **Join Trip with 6-Character Code**.
- **Smart Pit Stops & Stays:** Real **OpenStreetMap Overpass API** lookup for petrol bunks, cafes/rest areas, viewpoints, and hotels/motels along the active route (with offline fallback), group-size filtering, smart sorting, and one-tap **Set as Group Stop**.
- **Group Expense Splitter:** Splitwise-style tracker with Equal, Custom, and **By Vehicle** splits, **edit/delete**, **receipt photo attachments**, simplified **Settle Up** transfers, **Mark Paid / Undo**, and **Share Summary to WhatsApp**.
- **Crew & Vehicle Status:** Fully editable roster (add/edit/remove travelers, reassign vehicles, add/edit vehicles & fuel %), per-person photo/emoji avatars, real `tel:` calling, **Auto Sunset** live timer, automatic `online`/`offline` dead-zone detection with quota-safe local vault, and optional **Supabase** cloud sync.

## Run Locally

```bash
npm install
npm run dev
```

## Optional Multi-Phone Cloud Sync (Supabase)

To enable real cross-phone live GPS, chat, shared expenses, and Join-by-Code:

1. Create a free project at [supabase.com](https://supabase.com).
2. Run this SQL in the Supabase SQL editor:
   ```sql
   create table if not exists public.trips (
     join_code text primary key,
     trip_data jsonb not null,
     updated_at timestamptz not null default now()
   );
   alter table public.trips enable row level security;
   create policy "Allow public read/write trips by code"
     on public.trips for all using (true) with check (true);
   ```
3. Copy `.env.example` to `.env` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (or add them as GitHub Actions secrets).

*(For production SMS OTP & Google OAuth, wire up Supabase Auth or Firebase Auth.)*

## Signed Release Android APK (Optional)

By default, GitHub Actions builds a debug APK and publishes `RidePack.apk` to **Releases → `latest`**. To build a **signed release APK**, add these GitHub Repository Secrets:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

## Tech Stack

- React 19 + TypeScript + Vite 6 (lazy-loaded screens)
- Tailwind CSS v4 + Capacitor 9 Android
- Leaflet + OpenStreetMap (Nominatim + OSRM + Overpass)
- Lucide Icons + `qrcode`
