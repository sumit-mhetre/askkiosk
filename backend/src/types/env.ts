// Cloudflare Workers bindings and environment variables

export interface Env {
  // R2 buckets
  FILES: R2Bucket;
  PUBLIC_ASSETS: R2Bucket;

  // Queues
  PRINT_QUEUE: Queue;
  ALERT_QUEUE: Queue;

  // KV
  CACHE: KVNamespace;

  // Prisma Postgres connection string (via Prisma Accelerate)
  DATABASE_URL: string;

  // Env vars
  ENV: string;
  PLATFORM_COMMISSION_PCT: string;
  CODE_TTL_MINUTES: string;
  PRINTING_TIMEOUT_MINUTES: string;
  KIOSK_OFFLINE_THRESHOLD_MINUTES: string;
  MIN_PAYOUT_AMOUNT: string;

  // Secrets
  RAZORPAY_KEY_ID: string;
  RAZORPAY_KEY_SECRET: string;
  RAZORPAY_WEBHOOK_SECRET: string;
  JWT_SECRET: string;
  WHATSAPP_API_KEY?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  PLATFORM_ADMIN_EMAIL?: string;
  RAZORPAYX_ACCOUNT_NUMBER?: string; // your business virtual account number for payouts
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  DASHBOARD_URL?: string; // e.g. https://askkiosk.com/operator
}

// Context variables set by middleware
export interface Variables {
  prisma: any; // PrismaClient instance
  platformAdminId?: string;
  operatorId?: string;
  staffId?: string;
  staffRole?: string;
  customerId?: string;
  kioskId?: string; // for kiosk-agent routes
  requestId: string;
}

export type HonoEnv = { Bindings: Env; Variables: Variables };
