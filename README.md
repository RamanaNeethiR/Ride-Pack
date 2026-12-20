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

To enable real cross-phone sync for **trips, riding clubs, community posts, club group chats, and Discover public rides**:

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor**, paste and run **[supabase/schema.sql](supabase/schema.sql)** (creates `trips`, `clubs`, `posts`, `club_messages`, and `public_rides` with RLS policies and indexes).
3. Copy `.env.example` to `.env` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (or add both as GitHub Actions secrets for APK/IPA builds).
4. Without Supabase keys, RidePack starts completely fresh and stores everything locally on your device (`Local Only`).

### Real Phone SMS & Email OTP (Supabase Auth)

When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set, `LoginScreen` automatically switches from local preview mode to **real Supabase Auth OTP** (`/auth/v1/otp` & `/auth/v1/verify`) and **never displays OTP codes on screen**:

- **Phone SMS OTP:** In Supabase → **Authentication → Providers → Phone**, enable Phone Auth and connect an SMS provider (**Twilio** or **MSG91** for India `+91`).
- **Gmail / Email OTP:** In Supabase → **Authentication → Providers → Email**, enable Email OTP, and under **Authentication → Email Templates → Magic Link / Sign In**, include `{{ .Token }}` so users receive a 6-digit verification code directly in their inbox.

*(Without Supabase keys configured, RidePack displays a clearly labeled local preview code so you can test the login flow offline.)*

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
