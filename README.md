# GUJJAR'S PAY

Next-generation **digital wallet, UPI sandbox, 3D numberless card, Keeper savings, DigiGold & gaming rewards** Android app with your custom extruded **3D WebGL emblem** and a real **Node.js + SQLite backend**.

> **Important Notice (Sandbox Edition):**
> This project uses **Sandbox / Test Mode** (`@gpaysandbox`) backed by your own local SQLite database. Real-money UPI, bank account linking, card issuing, and KYC in India legally require **NPCI TPAP certification, RBI PPI licensing, a sponsor bank, and PCI-DSS infrastructure**. Never use demo receipts as real payment proof.

## Demo Login Credentials
- **Mobile:** `9876543210`
- **MPIN:** `1234`
- **UPI ID:** `arjun.gujjar@gpaysandbox`
*(Or tap **New Account** on the Welcome screen to register your own user inside SQLite.)*

## Features Included
- **Real 3D Extruded Custom Emblem (Three.js)** — Your uploaded emblem processed with background removed, vectorized to smooth SVG, and extruded into a beveled metallic 3D sculpture with orbiting rings, particles, studio lighting & drag rotation.
- **3D Numberless GujjarX Card** — Pointer/touch tilt with holographic foil glare, 3D Y-axis flip, reveal/hide card number & CVV, copy buttons, instant freeze/unfreeze, channel toggles, daily spend limit slider & 4 metallic finishes.
- **Scan & Pay (QR)** — Live camera QR scanner (`jsQR`), gallery QR upload, `upi://pay` parser, simulated merchant QR presets, 4-digit MPIN pad, Web Audio chime & Sandbox Receipt burst.
- **Keeper Savings Vaults** — Create goals, animated progress rings, deposit & withdraw atomically against your SQLite wallet.
- **DigiGold (24K Simulated)** — Live price curve SVG chart, buy/sell in ₹ or grams, P&L tracker.
- **Recharges, Bills & Gaming Codes** — Jio/Airtel/Vi/BSNL prepaid plans, Electricity/Wi-Fi/FASTag/DTH, and Google Play / BGMI / Free Fire / Steam / Valorant / Amazon / Zomato / Myntra sandbox voucher codes.
- **Gujjar's Studio** — Switch live between **Obsidian Gold**, **Royal Crimson**, **Volt Cyber**, and **Sapphire Ice** (recolors app shell, 3D emblem metal, card & QR!). Customize payment sound chimes.
- **GujjarX Flex** — Toggle 2× cashback & G-Coins multiplier inside Sandbox mode.
- **Interactive Scratch Cards** — HTML5 canvas scratch-off foil rewards credited directly to your SQLite wallet.
- **CSV Ledger Export & MPIN Change**.

## Run Locally (Frontend + Backend API + SQLite)
```bash
pnpm install
pnpm build
pnpm start
# Open http://localhost:4000
```
For hot-reload development:
```bash
pnpm dev:server   # Terminal 1: Express + SQLite API on :4000
pnpm dev:client   # Terminal 2: Vite frontend on :5173 (proxies /api -> :4000)
```

## Build Installable Android `.apk` (Free via GitHub Actions)
1. Push this folder to a GitHub repository (`main` branch).
2. Open the **Actions** tab → **Build GUJJAR'S PAY Android APK** → click **Run workflow**.
3. Download the compiled `app-debug.apk` artifact and install on Android.
*(Optional: set repository variable `VITE_API_URL` to your deployed backend URL, e.g. on Render/Railway/Fly.io, so the installed APK connects to your live cloud database.)*

Or build locally with Android Studio:
```bash
pnpm build
npx cap add android
npx cap sync android
npx cap open android
```

## Production Architecture Upgrade Path
To go live with real money in India later:
1. Replace `server/db.mjs` SQLite with managed PostgreSQL + encrypted secrets manager.
2. Integrate licensed payment rails (e.g., **Razorpay / Cashfree / Setu / Decentro** for UPI Intent, Collect, BBPS bills & Gift Cards).
3. For UPI handle issuance or numberless prepaid cards, partner with an RBI-licensed sponsor bank / PPI issuer & complete NPCI TPAP certification + Video KYC + PCI-DSS audit.
