# JMCANBOY Jewelry

Custom sterling silver grillz — Next.js + Appwrite + Stripe + Resend.

Domain: **jmcanboyjewelry.com**

## Stack

- Next.js (App Router) + TypeScript + Tailwind
- three.js (`@react-three/fiber` / `drei`)
- **Appwrite** — DB, Auth (admin), private Storage
- Stripe Checkout + webhooks
- Resend email
- Deploy on **Render** (free tier OK)

## Local setup

1. Copy `.env.example` → `.env.local` and fill values.
2. Follow **[appwrite/SETUP.md](appwrite/SETUP.md)** (database + 8 tables, bucket, admin user).
3. With `.env.local` filled: `npm run setup:appwrite` (idempotent columns/indexes/settings seed).
4. `npm install && npm run dev`
5. While private: open `http://localhost:3000/?preview=YOUR_PREVIEW_TOKEN`

## Deploy on Render (free)

Free web services **sleep when idle** — first hit after sleep is slow. Enter silver spot in Admin → Pricing weekly.

Mail-kit orders still missing a shipping address after 24 hours get one reminder from the Render cron job `shipping-address-reminder` (`render.yaml`). Opening admin pages never sends that email. The reminder is skipped if the address was saved at checkout, on the order page, or in admin, or if admin marks **Customer already replied**. Sync the Blueprint after deploy so Render creates the cron job. Cron jobs are billed by Render (about $1/month minimum).

### Option A — Blueprint

1. Push this repo to GitHub (already: `tevindonte/jmcanboyjewelry`).
2. [Render Dashboard](https://dashboard.render.com) → New → Blueprint → connect the repo (`render.yaml`).
3. Fill env vars marked `sync: false` (Appwrite, Stripe, Resend, `NEXT_PUBLIC_SITE_URL`, `PREVIEW_TOKEN`, `ADMIN_EMAIL`).
4. Deploy. Point `NEXT_PUBLIC_SITE_URL` at your `*.onrender.com` URL (or custom domain later).
5. Stripe webhook → `https://YOUR-SERVICE.onrender.com/api/webhooks/stripe`

### Option B — Manual web service

1. New → Web Service → this repo  
2. **Build:** `npm ci && npm run build`  
3. **Start:** `npm run start`  
4. **Node:** 22  
5. Add the same env vars as `.env.example`

### After deploy

1. Open `https://YOUR-SERVICE.onrender.com/?preview=PREVIEW_TOKEN`
2. `/admin/login` with the Appwrite user matching `ADMIN_EMAIL`
3. When ready: Admin → toggle `site_public`

## Confirmed pricing

Silver by tooth count ($150 for 1–2, $500 for 6 on 6, $620 for 8 on 8). Window matches plain. Deep cut and cuts/textures +$5/tooth, max +$40. Black +$25 and gold plating +$35 are checkout add-ons. Min $150 · kit $25 (not credited) · plain gold and platinum checkout on the average-tooth rule

## Scripts

`npm run dev` · `npm run build` · `npm test` · `npm run lint`

## GLB swap

```ts
// src/lib/model.config.ts
modelUrl: '/models/jmcanboy-arch.glb',
usePlaceholder: false,
```
