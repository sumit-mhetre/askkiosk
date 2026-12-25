# Phase 2 Complete - What was added

Phase 1 delivered the scaffold. Phase 2 fills in the business logic that makes v2 actually usable.

## What's new in Phase 2

### Templates: full fill-and-print flow
- `src/services/templateFill.ts` — fills AcroForm fields or overlays text at (x,y) coords on a PDF template
- `src/routes/specialty-jobs.ts` — `POST /api/templates/:id/create-job?kiosk=...`
- `src/pages/TemplateFillPage.tsx` — customer fills form on phone, pays, gets code
- Templates stored in R2 as PDFs; field schema in DB; filled PDFs uploaded fresh per job

### Photo presets: passport, stamp, PAN, ID card
- `src/services/photoPreset.ts` — accepts 1 photo, arranges N copies per A4 sheet at exact mm sizes
- `GET /api/photo/presets` — list sizes
- `POST /api/photo/create-job?kiosk=...` — multipart upload with `photo`, `preset`, `copies`, `mode`
- `src/pages/PhotoPresetPage.tsx` — customer picks preset + copies, uploads 1 photo, pays, gets code
- Pricing: by resulting sheet count (not pages)

### RazorpayX payouts (actual bank transfers)
- `src/lib/razorpayx.ts` — createContact, createFundAccount, createPayout, fetchPayout
- `POST /api/operator/bank/setup` — operator provides bank account or UPI VPA, we create contact + fund account
- Weekly cron now calls `createPayout` with correct mode (IMPS/NEFT/RTGS by amount)
- `src/pages/operator/Dashboard.tsx` — new "Bank" tab with setup form
- Env var added: `RAZORPAYX_ACCOUNT_NUMBER` (your business virtual account)

### WhatsApp templates (Meta Cloud API compliance)
- `src/services/whatsapp.ts` — `sendTemplate` for business-initiated messages (works outside 24h window)
- Queue consumer in `src/index.ts` now sends via template name, not raw text
- Template names: `low_paper_alert`, `kiosk_offline_alert`, `print_failure_alert`, `payout_processed_alert`, `kyc_update_alert`
- **You must create these templates in Meta Business Manager and get them approved before alerts work**

### Data migration from v1
- `prisma/migrate-from-v1.mjs` — reads from v1 Render Postgres, writes into v2 Cloudflare Postgres
- Migrates: kiosks (assigned to one default operator you specify), completed jobs (PRINTED_OK / FAILED_REFUNDED / EXPIRED), payments
- Skips: in-flight jobs, files (v1 files already lost), operators (v1 was single-operator)
- Honest limit: v1 kiosks keep their IDs, so you don't need to update the Windows agent's KIOSK_ID
- But you DO need to generate new kiosk keys via v2 operator dashboard and update start-agent.bat

### PWA
- `public/manifest.webmanifest` — installable on Android/iOS/desktop
- `public/sw.js` — minimal offline shell (landing + static assets), API always network-first
- `public/robots.txt`, `public/sitemap.xml`, `public/llms.txt`
- SEO: JSON-LD for Organization, SoftwareApplication, WebSite; OG + Twitter tags; `<noscript>` fallback

### Favicon
- `public/favicon.svg` — "A KIOSK" wordmark

## Operator schema changes

Added to `Operator`:
- `razorpayxContactId` — RazorpayX contact id
- `razorpayxFundAccountId` — RazorpayX fund account id (the actual payout destination)
- `bankAccountName`, `bankAccountNumber`, `bankIfsc`, `bankUpiVpa`

Run `npx prisma db push` again after pulling to update the DB.

## Secrets to add

```bash
cd backend
npx wrangler secret put RAZORPAYX_ACCOUNT_NUMBER
# Format: 11-digit virtual account number from your RazorpayX dashboard
```

## WhatsApp template examples (create in Meta Business Manager)

### `low_paper_alert` (Category: UTILITY)
```
Hi {{1}}, your kiosk "{{2}}" is running low on paper ({{3}} sheets left). Please refill soon.
- ASK Kiosk
```

### `kiosk_offline_alert` (Category: UTILITY)
```
Hi {{1}}, your kiosk "{{2}}" has gone offline. Please check the connection.
- ASK Kiosk
```

### `payout_processed_alert` (Category: UTILITY)
```
Hi {{1}}, your weekly payout of Rs {{3}} has been processed to your bank account. Reference: {{2}}.
- ASK Kiosk
```

Submit each template for approval. Usually approved within 24 hours. Until approved, operator alerts will fail silently (logged in `operatorAlert.whatsappSentAt` remains null).

## What's STILL honestly not done

1. **Email delivery** — the `email` channel path exists but doesn't actually send. You need to wire a provider (Resend / Postmark / Mailgun).
2. **Platform admin template upload UI** — templates have to be seeded via `prisma/seed.mjs` or inserted directly. No UI for uploading a new template PDF + fields JSON yet.
3. **Kiosk key rotation** — if a kiosk key leaks, you have to manually insert a new key in KV. No UI button yet.
4. **Operator onboarding wizard** — new operators see the dashboard raw; a guided checklist (complete profile → submit KYC → add bank → create first kiosk) would help.
5. **Receipt PDF generation** — after print, customer could get a GST invoice PDF. Not built.
6. **Platform settings UI** — commission %, default kiosk pricing, min payout: editable only via DB.
7. **Scanned document handling** — v2 still prints what customer uploads; no "turn this scan into B&W text" OCR flow.
8. **Multi-language template rendering** — fields have a `language` column, but Marathi/Hindi labels need UTF-8 fonts beyond Helvetica (which is Latin-only). For non-Latin templates you'll need to embed a Devanagari-capable font like Noto Sans Devanagari. Not wired yet.

## Deployment order (updated)

1. Deploy backend: `cd backend && npm install && npm run deploy`
2. Run `npm run db:push` to apply the new Operator columns
3. Add `RAZORPAYX_ACCOUNT_NUMBER` secret
4. Create WhatsApp templates in Meta Business Manager, wait for approval
5. Build + deploy frontend to Cloudflare Pages
6. Seed admin + default templates: `npm run db:seed`
7. If migrating from v1: `V1_DATABASE_URL=... V2_DATABASE_URL=... V1_OPERATOR_EMAIL=... V1_OPERATOR_PASSWORD=... node prisma/migrate-from-v1.mjs`
8. In operator dashboard: Settings → fill KYC info → submit KYC → Bank → link account → Kiosks → add kiosk → copy ID + key → update start-agent.bat on PC-A
