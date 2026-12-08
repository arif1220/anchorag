# AnchoragCoin — Crypto Mining Pool & Spot Exchange

Institutional crypto hashrate pool, live spot exchange, referral-gated registration, KYC withdrawal verification, and Admin management panel.

## Features
- **Live Market Prices**: Real-time price feed via server-side `/api/ticker` proxy (CoinGecko + Binance.US).
- **Referral-Gated Sign Up**: Registration requires an active Admin-issued referral code (`ANCHORAG2026` seeded initially; manage codes in Admin Panel).
- **KYC Withdrawal Gate**: Withdrawals are locked until a user submits KYC documents and an Admin approves them.
- **Admin Panel**: Manage KYC approvals/rejections, generate/toggle referral codes, and inspect/adjust user balances.
- **3D WebGL UI**: Interactive Three.js orbital backdrop and 3D mining core.

## Local Development
```bash
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:3000`.

## Push to GitHub
```bash
git init
git add .
git commit -m "Initial AnchoragCoin release"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
git push -u origin main
```

## Deploy Live on Hostinger (Node.js Web App / VPS)
1. Connect your GitHub repository in **Hostinger hPanel -> Websites -> Add Website -> Node.js Web App** (select **Node.js 22**).
2. Set the build and entry/start configuration:
   - **Build command**: `npm run build` (builds `dist/` and bundles Express entry `server.js`)
   - **Entry file / Start command**: `server.js` (or `npm start`)
3. Add Environment Variables in Hostinger:
   - `NODE_ENV=production`
   - `ADMIN_PASSWORD=your-strong-admin-password`
   - `SESSION_SECRET=your-random-32-char-secret`
   - `FORCE_HTTPS=true` (after activating free Let's Encrypt SSL in Hostinger hPanel -> Security -> SSL)
4. Deploy, enable **SSL** & **Force HTTPS** on your custom domain in Hostinger, and open `https://yourdomain.com`. Persistent user, KYC, and referral data is stored in `.data/store.json` on the server.
