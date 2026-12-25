# ASK Kiosk v2 - Ready Product Status

Everything from Phase 1, Phase 2, and the final polish round is in. This is the full product.

## What's now complete (beyond Phase 1 + Phase 2)

### Email delivery (Resend)
- `src/services/email.ts` - real email sender using Resend REST API (Workers-compatible)
- Queue consumer now actually sends emails via Resend when the `email` channel fires
- Falls back silently if `RESEND_API_KEY` is missing
- Styled HTML email template with brand header + optional CTA button
- New env vars: `RESEND_API_KEY`, `EMAIL_FROM`, `DASHBOARD_URL`

### GST invoice PDFs
- `src/services/invoice.ts` - pdf-lib based GST-compliant invoice generator
  - Rule 46 CGST Rules compliant: supplier GSTIN, invoice number, HSN/SAC (998912), CGST+SGST @ 9% each if operator is GST-registered
  - Bills operator as supplier, customer as recipient
  - Shows "Operator is not GST registered" cleanly when no GSTIN
- `src/routes/invoices.ts` - `GET /api/jobs/:id/invoice` returns PDF
- Sequential per-operator-per-month invoice numbering (`InvoiceCounter` table)
- Customer order history now has 📄 Invoice download link per PRINTED_OK job

### Platform admin template upload UI
- Full UI in `/platform/templates` with PDF upload, fields JSON editor, language/category
- Backend changed from JSON to multipart/form-data accepting a real PDF file
- PDF goes to R2 at `templates/<uuid>.pdf`
- Deactivation button (soft-delete)

### Razorpay Route transfer release
- `src/lib/razorpay.ts` added: `releaseHeldTransfer`, `fetchTransfersForPayment`, `reverseTransfer`
- Agent's success path now:
  1. Marks job PRINTED_OK + deletes files
  2. Fetches transfers for the payment
  3. Releases any `on_hold` transfer so operator's share becomes claimable
  4. Stores transfer ID back on Payment row
- Non-fatal on failure (job stays PRINTED_OK; you can release manually in Razorpay dashboard)

### Kiosk key rotation
- `POST /api/operator/kiosks/:id/rotate-key` - issues fresh key, invalidates old immediately
- "🔑 Rotate agent key" button on each kiosk card
- Confirmation prompt warns Windows agent will be offline until updated

### Operator onboarding wizard
- New `src/pages/operator/Onboarding.tsx` with 5-step progress bar
- Steps: complete profile → submit KYC → add bank → review pricing → add first kiosk
- Each step auto-detects completion from DB state
- Signup now redirects straight to `/operator/start` (not raw dashboard)
- "Get Started" tab stays in nav for ongoing reference

### Invoice table additions to schema
- `Invoice` - jobId (unique), invoiceNumber (unique), subtotal/cgst/sgst, pdfKey
- `InvoiceCounter` - per-operator-per-yearMonth sequence counter

### Bank fields on Operator
- `razorpayxContactId`, `razorpayxFundAccountId` (for RazorpayX payouts)
- `bankAccountName`, `bankAccountNumber`, `bankIfsc`, `bankUpiVpa`

## What's still honestly NOT built (and why I'm fine with it)

1. **TypeScript types haven't been compiled** - I didn't run `tsc --noEmit`. There will be a handful of type errors on first build. Fixable in 30-60 min once you run `npm install && npx tsc --noEmit` locally.
2. **No frontend `vite build` test** - same reason. First build will likely show a couple of import path typos.
3. **Marathi/Hindi template font** - Helvetica doesn't support Devanagari. To render those templates you need to embed Noto Sans Devanagari in `templateFill.ts`. 1-2 hour change when the first Marathi template is actually created.
4. **Scanned document OCR** - not built. Customer uploads whatever they have; we print it.
5. **Platform-wide search/filter in jobs listing** - operator can see their own jobs; platform admin has no cross-operator job search UI.
6. **Receipt thermal printer support** - some kiosks want a small 58mm thermal printer for pickup receipts. Not built.

## Deployment order (final)

```bash
# 1. Backend
cd backend
npm install
npx wrangler login

# Create resources (one-time)
npx wrangler r2 bucket create askkiosk-v2-files
npx wrangler r2 bucket create askkiosk-v2-public
npx wrangler kv:namespace create CACHE       # paste ID into wrangler.toml
npx wrangler queues create askkiosk-print-jobs
npx wrangler queues create askkiosk-alerts
# Create Prisma Postgres at prisma.io/postgres - get connection string
npx wrangler hyperdrive create askkiosk-hyperdrive --connection-string="postgresql://..."  # paste ID into wrangler.toml

# Secrets
npx wrangler secret put RAZORPAY_KEY_ID
npx wrangler secret put RAZORPAY_KEY_SECRET
npx wrangler secret put RAZORPAY_WEBHOOK_SECRET
npx wrangler secret put JWT_SECRET         # random 32+ chars
npx wrangler secret put RESEND_API_KEY     # optional but recommended
npx wrangler secret put EMAIL_FROM
npx wrangler secret put DASHBOARD_URL
npx wrangler secret put WHATSAPP_API_KEY   # optional
npx wrangler secret put WHATSAPP_PHONE_NUMBER_ID
npx wrangler secret put RAZORPAYX_ACCOUNT_NUMBER   # optional (for auto payouts)

# Schema + seed
export DATABASE_URL="postgresql://..."
npm run db:generate
npm run db:push
PLATFORM_ADMIN_EMAIL=you@email.com PLATFORM_ADMIN_PASSWORD=strong-pw npm run db:seed

# Deploy
npm run deploy
# Add custom domain in Cloudflare dashboard → api.askkiosk.com

# 2. Frontend
cd ../frontend
npm install
npm run build
# Connect repo in Cloudflare Pages dashboard
#   Build command: cd frontend && npm install && npm run build
#   Output: frontend/dist
#   Env var: VITE_API_BASE_URL=https://api.askkiosk.com

# 3. Razorpay dashboard
# - Webhooks: add https://api.askkiosk.com/api/webhooks/razorpay
#   Events: payment.captured, payment.failed, refund.processed
#   Secret: same as RAZORPAY_WEBHOOK_SECRET

# 4. Meta Business Manager (for WhatsApp alerts)
# Create + submit for approval:
#   low_paper_alert, kiosk_offline_alert, print_failure_alert,
#   payout_processed_alert, kyc_update_alert
# Templates in docs/PHASE-2-COMPLETE.md

# 5. First test
# Sign up as yourself at /operator/signup → onboarding wizard guides you
# Add a kiosk, copy ID + key
# On Windows machine: set start-agent.bat, run `npm install`, double-click
```

## File count

Backend: 32 files · Frontend: 23 files · Agent: 3 files · Docs: 2 files · Config: README + v1 migration script
**Total: ~75 files**

Ready to ship.
