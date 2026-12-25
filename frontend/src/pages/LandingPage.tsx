import { Link } from "react-router-dom";

/**
 * ASK Kiosk landing page.
 * Design direction: printing craft (paper + ink + registration mark red),
 * editorial serif display, technical sans body. The 6-digit code is the hero.
 */
export default function LandingPage() {
  return (
    <div className="bg-paper text-ink">
      {/* ── Nav ─────────────────────────────────────────────── */}
      <nav className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
        <Link to="/" className="flex items-baseline gap-1">
          <span className="font-display font-black text-2xl tracking-tightest">ASK</span>
          <span className="font-sans text-xs tracking-widest text-ink-muted">KIOSK</span>
        </Link>
        <div className="hidden md:flex items-center gap-8 text-sm font-medium">
          <Link to="/find" className="hover:text-press-red">Find a kiosk</Link>
          <a href="#how" className="hover:text-press-red">How it works</a>
          <a href="#services" className="hover:text-press-red">What you can print</a>
          <a href="#operators" className="hover:text-press-red">Own a kiosk</a>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/account/login" className="text-sm font-medium hover:text-press-red hidden sm:inline">
            Sign in
          </Link>
          <Link to="/operator/login" className="btn btn-primary text-sm">
            Operator portal
          </Link>
        </div>
      </nav>

      {/* ── Hero ────────────────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-6 pt-16 pb-28">
        <div className="grid md:grid-cols-[1.1fr_1fr] gap-16 items-center">
          {/* Left: editorial copy */}
          <div>
            <div className="flex items-center gap-3 mb-8">
              <span className="w-2 h-2 bg-press-red rounded-full" />
              <span className="text-xs tracking-widest text-ink-muted">
                PRINT NETWORK · 24 × 7 · PAN-INDIA
              </span>
            </div>
            <h1 className="font-display font-black leading-[0.95] tracking-tightest text-[72px] md:text-[96px]">
              Print on<br />
              demand<span className="text-press-red">.</span>
            </h1>
            <p className="font-sans text-ink-muted text-lg mt-8 max-w-md leading-relaxed">
              Walk up to any ASK Kiosk. Scan the QR, upload from your phone,
              pay, and collect your prints in under a minute. No app. No queue.
              No small talk with a shopkeeper.
            </p>
            <div className="flex flex-wrap items-center gap-4 mt-10">
              <Link to="/find" className="btn btn-brand">
                Find your nearest kiosk
              </Link>
              <a href="#how" className="btn btn-ghost">
                See how it works
              </a>
            </div>
          </div>

          {/* Right: the 6-digit code as a printed ticket */}
          <TicketHero />
        </div>
      </section>

      {/* ── Stat strip (honest numbers) ─────────────────────── */}
      <section className="border-y border-ink/10 bg-paper-dim">
        <div className="max-w-6xl mx-auto px-6 py-6 grid grid-cols-2 md:grid-cols-4 gap-6 text-sm">
          {[
            { k: "B&W",        v: "from ₹1 / page" },
            { k: "Color",      v: "from ₹3 / page" },
            { k: "Avg. print", v: "under 60 seconds" },
            { k: "Available",  v: "24 × 7, no app" },
          ].map((s) => (
            <div key={s.k} className="flex items-baseline gap-3">
              <span className="font-mono text-xs text-ink-muted uppercase">{s.k}</span>
              <span className="font-display font-semibold">{s.v}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── How it works ────────────────────────────────────── */}
      <section id="how" className="max-w-6xl mx-auto px-6 py-28">
        <div className="max-w-xl mb-16">
          <p className="font-mono text-xs tracking-widest text-ink-muted mb-3">
            HOW&nbsp;IT&nbsp;WORKS
          </p>
          <h2 className="font-display font-black text-5xl leading-tight tracking-tightest">
            Four actions.<br />
            Sixty seconds.
          </h2>
        </div>

        <ol className="grid md:grid-cols-4 gap-10">
          {[
            {
              step: "01",
              title: "Scan the QR",
              body: "Point your phone camera at the kiosk screen. The upload page opens in your browser.",
            },
            {
              step: "02",
              title: "Upload & configure",
              body: "Pick a PDF or photos. Choose copies, color or B&W, single or double sided.",
            },
            {
              step: "03",
              title: "Pay with UPI",
              body: "Any UPI app, card, or wallet. Razorpay handles the rest. You get a 6-digit code.",
            },
            {
              step: "04",
              title: "Collect your prints",
              body: "Type the code on the kiosk. Pick up your prints from the slot. Done.",
            },
          ].map((s) => (
            <li key={s.step} className="relative">
              <div className="font-mono text-[11px] text-press-red mb-4">· {s.step}</div>
              <h3 className="font-display font-bold text-xl mb-3">{s.title}</h3>
              <p className="text-ink-muted text-sm leading-relaxed">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ── Services (shop rate-card vernacular) ────────────── */}
      <section id="services" className="bg-paper-dim border-y border-ink/10">
        <div className="max-w-6xl mx-auto px-6 py-28 grid md:grid-cols-[1fr_1.4fr] gap-16">
          <div>
            <p className="font-mono text-xs tracking-widest text-ink-muted mb-3">
              WHAT&nbsp;YOU&nbsp;CAN&nbsp;PRINT
            </p>
            <h2 className="font-display font-black text-5xl leading-tight tracking-tightest">
              Anything you&apos;d<br />
              normally print.
            </h2>
            <p className="text-ink-muted mt-6 leading-relaxed">
              Prices shown are the platform minimum. Each operator sets their
              own rate within a range. The kiosk shows the final price before you pay.
            </p>
          </div>

          <ul className="divide-y divide-ink/10 font-sans">
            {[
              { name: "Document (PDF, Word, image)",       note: "Most common. B&W or color.",      price: "from ₹1 / pg" },
              { name: "Passport & stamp photos",           note: "Auto-arranged per sheet.",         price: "from ₹20 / sheet" },
              { name: "Indian form templates",             note: "Bonafide, RTI, rental agreement.", price: "from ₹2 / pg" },
              { name: "Project reports & dissertations",   note: "High-volume rate.",                price: "from ₹0.80 / pg" },
              { name: "ID card & bus pass reprints",       note: "From your saved documents.",       price: "from ₹5 / card" },
              { name: "Resumes & cover letters",           note: "Pay slightly extra for color.",    price: "from ₹2 / pg" },
            ].map((s) => (
              <li key={s.name} className="flex items-baseline justify-between py-5 gap-6">
                <div className="flex gap-4 items-baseline">
                  <span className="w-1.5 h-1.5 rounded-full bg-ink shrink-0 translate-y-[-3px]" />
                  <div>
                    <div className="font-semibold">{s.name}</div>
                    <div className="text-xs text-ink-muted">{s.note}</div>
                  </div>
                </div>
                <div className="font-mono text-sm text-press-red whitespace-nowrap">{s.price}</div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Trust / proof strip ─────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-6 py-28">
        <div className="grid md:grid-cols-3 gap-12">
          <ProofPoint
            k="Secure"
            title="Razorpay handles the payment."
            body="Your card or UPI details never touch our servers. Failed prints auto-refund within 24 hours."
          />
          <ProofPoint
            k="Private"
            title="Files delete after printing."
            body="Successful jobs: your file is deleted the moment the printer confirms. We keep only the amount and sheet count for the invoice."
          />
          <ProofPoint
            k="Honest"
            title="No surprise fees."
            body="You see the exact total before you pay. The kiosk shows what will be printed. If the paper runs out, we tell you before you pay."
          />
        </div>
      </section>

      {/* ── Operator pitch (receipt-style) ──────────────────── */}
      <section id="operators" className="bg-ink text-paper">
        <div className="max-w-6xl mx-auto px-6 py-28 grid md:grid-cols-[1.1fr_1fr] gap-16 items-center">
          <div>
            <p className="font-mono text-xs tracking-widest text-press-red mb-3">
              FOR&nbsp;OPERATORS
            </p>
            <h2 className="font-display font-black text-5xl leading-tight tracking-tightest">
              Place a kiosk.<br />
              Earn while you sleep.
            </h2>
            <p className="text-paper/70 mt-6 leading-relaxed max-w-md">
              Own a shop, canteen, PG, or office with foot traffic? Place an ASK
              Kiosk, set your rates, and get a weekly payout. We handle the
              software, payments, and customer support.
            </p>
            <ul className="space-y-4 mt-8 text-paper/90">
              {[
                "You set the rates. Platform takes 15%.",
                "Weekly payout to your bank via RazorpayX.",
                "WhatsApp alerts when paper runs low or a kiosk goes offline.",
                "Live dashboard: per-kiosk revenue, hours, sheet count.",
                "KYC via Razorpay, no separate paperwork.",
              ].map((line) => (
                <li key={line} className="flex items-start gap-3">
                  <span className="text-press-red font-mono mt-0.5">▸</span>
                  <span className="text-sm">{line}</span>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-4 mt-10">
              <Link to="/operator/signup" className="btn btn-brand">
                Apply to become an operator
              </Link>
              <Link to="/operator/login" className="text-sm font-medium underline underline-offset-4 decoration-paper/40 hover:decoration-paper">
                Already have an account?
              </Link>
            </div>
          </div>

          {/* Receipt-style earnings calculator */}
          <EarningsReceipt />
        </div>
      </section>

      {/* ── FAQ ─────────────────────────────────────────────── */}
      <section className="max-w-4xl mx-auto px-6 py-28">
        <p className="font-mono text-xs tracking-widest text-ink-muted mb-3">
          QUESTIONS
        </p>
        <h2 className="font-display font-black text-5xl leading-tight tracking-tightest mb-12">
          Short answers.
        </h2>

        <div className="space-y-0 border-t border-ink/10">
          {[
            {
              q: "Do I need to install an app?",
              a: "No. The kiosk shows a QR. Scan it with your phone camera and the upload page opens in your browser. Works on any smartphone.",
            },
            {
              q: "What if the print fails halfway?",
              a: "The kiosk reports back to our system. If the print doesn't complete, you get an automatic refund to the same UPI/card within 24 hours. No support ticket needed.",
            },
            {
              q: "Can I upload from WhatsApp or email?",
              a: "Soon. For now, download the file to your phone first, then upload from the kiosk flow. We're working on WhatsApp pickup.",
            },
            {
              q: "Where is the nearest kiosk?",
              a: (
                <>
                  Check the <Link to="/find" className="text-press-red underline underline-offset-4">kiosk map</Link>. We're rolling out across Maharashtra and Karnataka through 2027.
                </>
              ),
            },
            {
              q: "I run a shop. How does the operator model work?",
              a: "You buy or lease a kiosk, we handle the software and payments. You set your own rates, we take 15% platform fee. Payouts are weekly via IMPS/NEFT.",
            },
          ].map((item) => (
            <details
              key={item.q}
              className="group border-b border-ink/10 py-6 cursor-pointer"
            >
              <summary className="flex items-baseline justify-between gap-6 list-none">
                <span className="font-display font-semibold text-xl">{item.q}</span>
                <span className="font-mono text-press-red text-xl group-open:rotate-45 transition-transform">
                  +
                </span>
              </summary>
              <div className="text-ink-muted mt-4 leading-relaxed max-w-2xl">
                {item.a}
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────── */}
      <footer className="border-t border-ink/10 bg-paper-dim">
        <div className="max-w-6xl mx-auto px-6 py-12 grid md:grid-cols-4 gap-10 text-sm">
          <div>
            <div className="flex items-baseline gap-1 mb-4">
              <span className="font-display font-black text-xl tracking-tightest">ASK</span>
              <span className="font-sans text-[10px] tracking-widest text-ink-muted">KIOSK</span>
            </div>
            <p className="text-ink-muted text-xs leading-relaxed">
              A print network for India. Self-service, 24×7, no app required.
            </p>
          </div>
          <FooterCol
            title="For customers"
            links={[
              ["Find a kiosk", "/find"],
              ["Form templates", "/templates"],
              ["Photo printing", "/photo"],
              ["My library", "/account/library"],
            ]}
          />
          <FooterCol
            title="For operators"
            links={[
              ["Apply", "/operator/signup"],
              ["Operator login", "/operator/login"],
            ]}
          />
          <FooterCol
            title="Company"
            links={[
              ["Terms", "#"],
              ["Privacy", "#"],
              ["Contact", "mailto:hello@askkiosk.com"],
            ]}
          />
        </div>
        <div className="border-t border-ink/10">
          <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between text-xs text-ink-muted">
            <span>© 2026 ASK Kiosk Technologies.</span>
            <span className="font-mono">v2 · Mumbai / Ichalkaranji</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────── */
/* Hero visual: the 6-digit code as a printed ticket           */
/* ─────────────────────────────────────────────────────────── */

function TicketHero() {
  return (
    <div className="relative">
      {/* Floating label */}
      <div className="absolute -top-6 left-6 bg-press-red text-paper font-mono text-[11px] px-3 py-1 tracking-widest rotate-[-3deg] z-10">
        YOUR&nbsp;PRINT&nbsp;TICKET
      </div>

      <div className="relative bg-white border-2 border-ink p-10 ticket-border" style={{ borderStyle: "dashed" }}>
        {/* Top meta row */}
        <div className="flex items-center justify-between text-[10px] font-mono text-ink-muted mb-6">
          <span>ASK · KIOSK · 24×7</span>
          <span>25 · DEC · 2026</span>
        </div>

        {/* Big digits */}
        <div className="flex items-center justify-center gap-2 py-4">
          {["4","2","9","1","3","7"].map((d, i) => (
            <span key={i} className="digit-cell">{d}</span>
          ))}
        </div>

        <p className="text-center text-xs text-ink-muted mt-5 mb-8 leading-relaxed">
          Enter this code on the kiosk screen.<br />
          Collect from the slot below.
        </p>

        {/* Receipt-style separator */}
        <div className="border-t border-dashed border-ink/40 my-6" />

        {/* Receipt-style details */}
        <dl className="grid grid-cols-2 gap-y-2 text-sm font-mono">
          <dt className="text-ink-muted">Pages</dt>
          <dd className="text-right">8 × 1 copy</dd>
          <dt className="text-ink-muted">Mode</dt>
          <dd className="text-right">B&amp;W, duplex</dd>
          <dt className="text-ink-muted">Sheets</dt>
          <dd className="text-right">4</dd>
          <dt className="font-semibold text-ink">Total</dt>
          <dd className="text-right font-semibold text-ink">₹ 8.00</dd>
        </dl>
      </div>

      {/* Tear stub below */}
      <div className="h-3 bg-paper" />
      <div className="relative bg-white border-2 border-ink border-t-0 h-8 flex items-center justify-center" style={{ borderStyle: "dashed" }}>
        <span className="font-mono text-[10px] tracking-widest text-ink-muted">
          · · · · · · · · ·
        </span>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────── */
/* Proof point for the trust strip                              */
/* ─────────────────────────────────────────────────────────── */

function ProofPoint({ k, title, body }: { k: string; title: string; body: string }) {
  return (
    <div>
      <div className="font-mono text-[11px] text-press-red mb-3">· {k.toUpperCase()}</div>
      <h3 className="font-display font-bold text-2xl leading-snug mb-3">{title}</h3>
      <p className="text-ink-muted leading-relaxed text-sm">{body}</p>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────── */
/* Earnings calculator receipt                                  */
/* ─────────────────────────────────────────────────────────── */

function EarningsReceipt() {
  const rows = [
    ["Avg jobs / day",        "40"],
    ["Avg ticket",            "₹ 8.00"],
    ["Daily gross",           "₹ 320.00"],
    ["Monthly gross (× 30)",  "₹ 9,600"],
    ["Platform fee (15%)",    "− ₹ 1,440"],
  ];
  return (
    <div className="bg-paper text-ink max-w-sm mx-auto md:ml-auto p-8 border-2 border-paper/20" style={{ fontFamily: "JetBrains Mono, monospace" }}>
      <div className="text-xs text-ink-muted mb-1">EARNINGS · ILLUSTRATIVE</div>
      <div className="text-xs text-ink-muted mb-6">Per kiosk, moderate traffic</div>
      <div className="border-t-2 border-dashed border-ink/30" />
      <dl className="divide-y divide-ink/10">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between py-3 text-sm">
            <dt className="text-ink-muted">{k}</dt>
            <dd className="font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="border-t-2 border-dashed border-ink/30" />
      <div className="flex items-center justify-between pt-4">
        <span className="text-xs text-ink-muted">YOUR SHARE / MONTH</span>
        <span className="font-sans font-display font-black text-3xl text-press-red">
          ₹ 8,160
        </span>
      </div>
      <p className="text-[10px] text-ink-muted mt-4 leading-relaxed">
        Illustrative only. Real earnings depend on location, pricing, and hours.
        Weekly payout to your bank.
      </p>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────── */
/* Footer column                                                */
/* ─────────────────────────────────────────────────────────── */

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <div className="font-mono text-[11px] tracking-widest text-ink-muted mb-4">
        {title.toUpperCase()}
      </div>
      <ul className="space-y-2 text-sm">
        {links.map(([label, href]) => (
          <li key={label}>
            {href.startsWith("/") ? (
              <Link to={href} className="hover:text-press-red">{label}</Link>
            ) : (
              <a href={href} className="hover:text-press-red">{label}</a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
