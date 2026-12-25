# Auto-Deploy Setup

GitHub Actions auto-deploys to Cloudflare on every push to main. One-time setup below.

## 1. Generate a Cloudflare API token

1. Go to https://dash.cloudflare.com/profile/api-tokens
2. Click "Create Token"
3. Pick "Edit Cloudflare Workers" template → "Use template"
4. Confirm the permissions and account/zone resources
5. Click "Continue to summary" → "Create Token"
6. Copy the token (shown ONCE)

## 2. Find your Cloudflare Account ID

1. Dashboard → right sidebar → "Account ID"
2. Copy it

## 3. Add GitHub secrets

1. Go to https://github.com/sumit-mhetre/askkiosk/settings/secrets/actions
2. Click "New repository secret" for each of these:

| Name | Value |
|------|-------|
| `CLOUDFLARE_API_TOKEN` | the token from step 1 |
| `CLOUDFLARE_ACCOUNT_ID` | the account ID from step 2 |
| `DATABASE_URL` | the Prisma Postgres `postgres://...` string |
| `VITE_API_BASE_URL` | your backend URL (e.g. `https://askkiosk-v2-backend.YOURNAME.workers.dev`) |

## 4. (Optional) Trigger first run manually

- Go to https://github.com/sumit-mhetre/askkiosk/actions
- Click "Deploy Backend to Cloudflare Workers" → "Run workflow"
- Then "Deploy Frontend to Cloudflare Pages" → "Run workflow"

From now on, every `git push` to main auto-deploys whichever part changed.

## What NOT to put in GitHub secrets

- `JWT_SECRET`, `RAZORPAY_*`, `RESEND_API_KEY`, `WHATSAPP_API_KEY` etc. stay as Cloudflare Worker secrets (set via `npx wrangler secret put` once). GitHub Actions does NOT need to see those — the already-deployed Worker reads them from its own environment at runtime.

## Troubleshooting

- **"Resource not found" on first deploy**: the KV/R2/Queues referenced in wrangler.toml must exist. Create them once via wrangler CLI from your machine, then wrangler.toml IDs won't change.
- **"Prisma Client not generated"**: workflow runs `prisma generate` automatically now.
- **Pages deploy says "project not found"**: create the Pages project once in the Cloudflare dashboard (empty project named `askkiosk-v2`), then the workflow can push builds to it.
