# ASK Kiosk v2 - Multi-Tenant Self-Service Print SaaS

Built from scratch on Cloudflare (Workers + Pages + R2 + Hyperdrive + Queues + Cron).

## What's new in v2 vs v1

### Multi-tenant SaaS
- Operators self-signup with KYC via Razorpay Route linked accounts
- Each operator has own pricing, kiosks, brand, revenue dashboard
- Weekly payouts to operator bank accounts, platform takes commission (default 15%)
- Platform admin console for operator onboarding, KYC approval, stats

### Unique customer features (USPs)
1. **Print here, collect anywhere** - codes valid across all kiosks of same operator
2. **Saved documents** - customer accounts via phone OTP, encrypted document library, 1-click reprint
3. **Indian form templates** - bonafide, RTI, rental agreements, pre-filled on phone
4. **Photo printing presets** - passport, stamp, PAN, ID card sizes
5. **Public kiosk finder** - map view with live status (online/paper level)
6. **Smart queue** - position + estimated time at kiosk
7. **White-label operator branding** - operator logo + color on customer phone

### Operator features
- Revenue dashboard (per-kiosk breakdown)
- WhatsApp alerts (low paper, kiosk offline, print failures)
- Staff accounts with roles (Staff / Accountant / Manager)
- Live paper tracking (in-flight aware)
- Weekly automated payouts

### Technical wins
- **No cold starts** - Workers run instantly, no Render-style sleep
- **Persistent files** - R2 storage, never lost on restart
- **Queue-based job processing** - Cloudflare Queues replaces fragile polling
- **Cron watchdog** - stuck jobs auto-refunded, kiosks go offline cleanly

## Stack

| Layer | Tech |
|-------|------|
| Backend runtime | Cloudflare Workers |
| HTTP framework | Hono |
| Database | Prisma Postgres (Cloudflare-hosted) via Hyperdrive |
| ORM | Prisma 6 with pg adapter |
| File storage | Cloudflare R2 |
| Job queue | Cloudflare Queues |
| Scheduling | Cloudflare Cron Triggers |
| KV / sessions | Cloudflare KV |
| Payments | Razorpay + Razorpay Route (for operator settlements) |
| Alerts | WhatsApp Cloud API + email |
| Frontend | Vite + React + TypeScript + Tailwind |
| Frontend hosting | Cloudflare Pages |
| Print agent | Node.js + SumatraPDF (Windows machine at kiosk) |

## Repo layout

```
askkiosk-v2/
├── backend/          # Cloudflare Workers backend
│   ├── src/
│   │   ├── index.ts        # Entry (HTTP + Cron + Queue consumer)
│   │   ├── routes/         # Hono routers
│   │   ├── services/       # Business logic (pricing, paper, queue, cron)
│   │   ├── middleware/     # Auth, CORS, Prisma injection
│   │   ├── lib/            # Prisma, JWT, password, Razorpay, R2
│   │   └── types/          # TypeScript env types
│   ├── prisma/
│   │   ├── schema.prisma   # All tables
│   │   └── seed.mjs        # Platform admin + templates seed
│   └── wrangler.toml       # Cloudflare config
├── frontend/         # Vite + React + Tailwind
│   ├── src/
│   │   ├── main.tsx        # Router
│   │   ├── pages/          # Landing, PhoneFlow, KioskScreen, Operator, Customer, Platform
│   │   └── lib/            # API client, Razorpay loader
│   └── vite.config.ts
└── kiosk-agent-windows/
    ├── agent.js            # Polls backend, downloads, prints via SumatraPDF
    └── start-agent.bat     # Env wrapper
```

## Setup (one-time)

### 1. Cloudflare resources

```bash
# In backend/
npm install

# Create Prisma Postgres database on Cloudflare
npx wrangler login
# In Cloudflare dashboard: Workers & Pages → D1 or go to Prisma Postgres:
# https://prisma.io/postgres → create new DB, get connection string

# Create R2 buckets
npx wrangler r2 bucket create askkiosk-v2-files
npx wrangler r2 bucket create askkiosk-v2-public

# Create KV namespace
npx wrangler kv:namespace create CACHE
# Copy the ID into wrangler.toml under [[kv_namespaces]]

# Create Queues
npx wrangler queues create askkiosk-print-jobs
npx wrangler queues create askkiosk-alerts

# Create Hyperdrive config for Postgres
npx wrangler hyperdrive create askkiosk-hyperdrive \
  --connection-string="postgresql://user:pass@host/dbname"
# Copy the ID into wrangler.toml under [[hyperdrive]]
```

### 2. Environment secrets

```bash
cd backend
npx wrangler secret put RAZORPAY_KEY_ID
npx wrangler secret put RAZORPAY_KEY_SECRET
npx wrangler secret put RAZORPAY_WEBHOOK_SECRET
npx wrangler secret put JWT_SECRET            # any random 32+ char string
npx wrangler secret put WHATSAPP_API_KEY      # optional, for alerts
npx wrangler secret put WHATSAPP_PHONE_NUMBER_ID  # optional
npx wrangler secret put PLATFORM_ADMIN_EMAIL  # optional
```

### 3. Database schema + seed

```bash
cd backend
export DATABASE_URL="postgresql://..."   # your Prisma Postgres connection string

npm run db:generate
npm run db:push          # creates all tables
PLATFORM_ADMIN_EMAIL="your@email.com" PLATFORM_ADMIN_PASSWORD="change-me" npm run db:seed
```

### 4. Deploy backend

```bash
cd backend
npm run deploy
# Deployed to: https://askkiosk-v2-backend.workers.dev
# Add custom domain in Cloudflare dashboard → api.askkiosk.com
```

### 5. Deploy frontend

```bash
cd frontend
npm install
npm run build

# Option A: Cloudflare Pages via Git
#   Connect this repo in Cloudflare dashboard
#   Build command: cd frontend && npm install && npm run build
#   Build output: frontend/dist
#   Env var: VITE_API_BASE_URL=https://api.askkiosk.com

# Option B: Direct wrangler deploy
npx wrangler pages deploy dist --project-name=askkiosk-v2
```

### 6. Razorpay webhook

In Razorpay dashboard → Webhooks:
- URL: `https://api.askkiosk.com/api/webhooks/razorpay`
- Events: `payment.captured`, `payment.failed`, `refund.processed`
- Secret: same as `RAZORPAY_WEBHOOK_SECRET`

### 7. Windows print agent (per kiosk)

On each kiosk's Windows machine:

1. Install Node.js LTS, SumatraPDF, HP printer driver.
2. Copy `kiosk-agent-windows/` folder to the machine.
3. In operator dashboard → Kiosks → Add Kiosk. Copy the **Kiosk ID** and **Agent Key** (shown ONCE).
4. Edit `start-agent.bat` and paste the values.
5. Run `npm install` in the agent folder.
6. Double-click `start-agent.bat`. Agent polls every 3 seconds.

## Operator onboarding flow

1. Operator signs up at `/operator/signup`
2. Completes profile with PAN + address
3. Submits KYC → backend calls Razorpay Create Linked Account
4. Platform admin reviews in `/platform/kyc`, approves/rejects
5. Once approved, operator can create kiosks and go live
6. Payouts run weekly (Mondays 2am IST via cron)

## Customer flow

### Guest (no account)
Scan QR → Upload → Pay → Code → Kiosk

### Logged in (phone OTP)
Login once → Save Aadhar/marksheet → Reprint with 1 tap at any kiosk

## Platform commission flow

- Default 15% platform fee on each transaction
- Settings → override per operator if needed
- Razorpay Route splits payment at source:
  - `on_hold: 1` holds operator's share until print confirmed
  - On PRINTED_OK: hold released
  - On FAILED_REFUNDED: full refund (including operator's share) via watchdog

## Key endpoints

### Public
- `GET /api/health` - health check
- `GET /api/kiosk/:id/info` - kiosk + operator + paper status
- `POST /api/upload?kiosk=...` - upload files
- `POST /api/jobs/:id/configure` - set copies/mode
- `POST /api/jobs/:id/create-order` - start payment
- `POST /api/jobs/:id/verify` - verify payment, get code
- `POST /api/kiosk/:kioskId/claim` - enter code at kiosk
- `GET /api/kiosks/find?city=...` - public kiosk map
- `GET /api/templates` - browse form templates

### Agent (needs `x-kiosk-id` + `x-kiosk-key` headers)
- `POST /api/agent/heartbeat`
- `GET /api/agent/next` - next PRINTING job
- `GET /api/agent/file/:token` - download file by signed token
- `POST /api/agent/jobs/:id/result` - report success/failure

### Operator (needs Bearer token)
- `/api/operator/me` - profile
- `/api/operator/kiosks` - CRUD
- `/api/operator/pricing` - set rates
- `/api/operator/revenue?range=today|week|month|all`
- `/api/operator/payouts`
- `/api/operator/staff` - add/remove staff
- `/api/operator/alerts` - WhatsApp alert history
- `/api/operator/kyc/submit`

### Platform admin (needs Bearer token)
- `/api/platform/operators` - list all
- `/api/platform/operators/:id/kyc` - approve/reject
- `/api/platform/stats` - platform-wide metrics

### Customer (needs Bearer token)
- `/api/customer/me`
- `/api/customer/documents` - saved docs
- `/api/customer/documents/:id/reprint` - 1-click reprint
- `/api/customer/orders` - history

## Cron schedule

- Every 2 min: watchdog (stuck PRINTING auto-refund, expired codes)
- Every 5 min: detect offline kiosks → operator WhatsApp alert
- Monday 2am IST: weekly payouts

## Migration from v1

**v1 data is NOT migrated automatically.** v1 runs on Render; v2 runs on Cloudflare with different schema.

Suggested path:
1. Deploy v2 in parallel (don't shut v1 down yet)
2. Create your own operator account on v2
3. Add your kiosks in v2 operator dashboard
4. Test end-to-end on v2 with a real print job
5. Update kiosk Windows agents to v2 endpoints when ready
6. Decommission v1 after 1 week of v2 running smoothly

## Honest caveats

1. **WhatsApp API costs ~₹0.30 per conversation.** We absorb this at platform level up to 10k alerts/month; after that we'll ask operators to pay or disable WhatsApp.
2. **Razorpay Route linked accounts require real KYC** - operators cannot accept payments until Razorpay approves their linked account. This takes 1-3 business days.
3. **Cloudflare Workers has a 50ms CPU time limit per invocation** on the free tier. Backend code is tuned for this, but a Prisma query with 100+ rows can approach the limit. We paginate heavily.
4. **R2 egress is free, but there's a 10GB storage limit on free tier.** Files are deleted after successful print, so this is rarely an issue.
5. **The Windows print agent is still a weak link.** If the printer paper jams, the agent will retry twice then auto-refund. The operator gets a WhatsApp alert. But there's no way to recover a jammed job automatically - operator has to manually reprint.
6. **Multi-operator pricing in search results** - we show operators side-by-side on the Find Kiosk page. If an operator complains about price comparison hurting them, we may hide prices until a kiosk is selected.

## What's deliberately NOT in v2 yet

- Mobile apps (web-only for now; PWA install works)
- Platform-wide loyalty program (operators run their own promos)
- Scheduled print jobs ("print this every Monday")
- Multi-currency (INR only)
- Non-print services (scanning, lamination) - possible phase 2

---

Built with hard trade-offs. Ship early, iterate with real operators.
