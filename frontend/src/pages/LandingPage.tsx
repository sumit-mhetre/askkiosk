import { Link } from "react-router-dom";

/**
 * ASK Kiosk landing page.
 * Brand: deep navy #0B1228 + bright blue accent #4D90FE
 * Logo: "ASK" bold + "Kiosk" light with blue underline mark
 * No emoji — line-icon system only.
 */
export default function LandingPage() {
  return (
    <div className="bg-brand-900 text-white min-h-screen">
      {/* Decorative glow backdrop */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-[600px] h-[600px] ring-glow rounded-full" />
        <div className="absolute top-1/3 -left-40 w-[500px] h-[500px] ring-glow rounded-full opacity-50" />
      </div>

      <div className="relative">
        {/* ── Nav ─────────────────────────────────────────────── */}
        <nav className="max-w-7xl mx-auto px-6 py-6 flex items-center justify-between">
          <Logo />
          <div className="hidden md:flex items-center gap-10 text-sm font-medium text-slate-300">
            <a href="#how" className="hover:text-brand-400 transition-colors">How it works</a>
            <a href="#features" className="hover:text-brand-400 transition-colors">Features</a>
            <a href="#operators" className="hover:text-brand-400 transition-colors">For operators</a>
            <Link to="/find" className="hover:text-brand-400 transition-colors">Find a kiosk</Link>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/account/login" className="text-sm text-slate-300 hover:text-white hidden sm:inline">
              Sign in
            </Link>
            <Link to="/operator/login" className="btn btn-brand text-sm">
              Operator Portal
            </Link>
          </div>
        </nav>

        {/* ── Hero ────────────────────────────────────────────── */}
        <section className="max-w-7xl mx-auto px-6 pt-16 pb-24">
          <div className="grid md:grid-cols-[1.1fr_1fr] gap-12 items-center">
            {/* Left: copy */}
            <div>
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-500/15 border border-brand-500/20 text-brand-400 text-xs font-semibold mb-8 tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-500 animate-pulse" />
                SELF-SERVICE PRINT STATIONS
              </div>
              <h1 className="font-display font-black leading-[0.95] tracking-tightest text-[64px] md:text-[88px]">
                Print smarter.<br />
                <span className="bg-gradient-to-r from-brand-400 to-brand-500 bg-clip-text text-transparent">
                  Skip the queue.
                </span>
              </h1>
              <p className="text-slate-300 text-lg mt-8 max-w-lg leading-relaxed">
                Scan the QR on any ASK Kiosk, upload from your phone, pay via UPI,
                and collect your prints in under a minute. No app. No queue. No shopkeeper.
              </p>
              <div className="flex flex-wrap items-center gap-6 mt-8 text-sm text-slate-400">
                <span className="flex items-center gap-2"><IconCheck /> No app</span>
                <span className="flex items-center gap-2"><IconCheck /> No signup</span>
                <span className="flex items-center gap-2"><IconCheck /> Secure &amp; private</span>
              </div>
              <div className="flex flex-wrap items-center gap-4 mt-10">
                <Link to="/find" className="btn btn-brand">
                  Find your nearest kiosk
                </Link>
                <a href="#how" className="btn btn-ghost">
                  See how it works
                </a>
              </div>
            </div>

            {/* Right: kiosk visual */}
            <KioskVisual />
          </div>
        </section>

        {/* ── Features strip ──────────────────────────────────── */}
        <section id="features" className="max-w-7xl mx-auto px-6 py-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <FeatureTile icon={<IconClock />}     title="Available 24 × 7"   body="Print any time, any day" />
            <FeatureTile icon={<IconShield />}    title="Secure &amp; Private" body="Files deleted after printing" />
            <FeatureTile icon={<IconRefresh />}   title="Auto Refund"        body="Refund if the job doesn't print" />
            <FeatureTile icon={<IconLocation />}  title="Any Kiosk"          body="Use your code at any station" />
          </div>
        </section>

        {/* ── How it works ────────────────────────────────────── */}
        <section id="how" className="max-w-7xl mx-auto px-6 py-24">
          <div className="text-center mb-16">
            <h2 className="font-display font-black text-5xl md:text-6xl tracking-tightest">
              How it works
            </h2>
            <div className="h-1 w-24 bg-gradient-to-r from-brand-400 to-brand-600 mx-auto mt-6 rounded-full" />
          </div>

          <div className="grid md:grid-cols-4 gap-6 relative">
            <StepCard n="01" icon={<IconScan />}   title="Scan"   body="Scan the QR on the kiosk with your phone camera." />
            <StepCard n="02" icon={<IconUpload />} title="Upload" body="Pick your file. Choose color, copies and sides." />
            <StepCard n="03" icon={<IconCard />}   title="Pay"    body="Pay via UPI, card or wallet. You get a 6-digit code." />
            <StepCard n="04" icon={<IconPrint />}  title="Print"  body="Enter the code on any kiosk and collect your prints." />
          </div>
        </section>

        {/* ── What you can print ──────────────────────────────── */}
        <section className="max-w-7xl mx-auto px-6 py-24">
          <div className="text-center mb-14">
            <h2 className="font-display font-black text-4xl md:text-5xl tracking-tightest">
              What you can print
            </h2>
            <p className="text-slate-400 mt-4 max-w-xl mx-auto">
              Everything you&apos;d normally print at a shop. Now self-service, anytime.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            <UseCard icon={<IconDoc />}      title="Documents"         body="PDFs, Word files, images. Black &amp; white or colour." />
            <UseCard icon={<IconPhoto />}    title="Photos"            body="Passport, stamp and PAN card sizes. Auto-arranged." />
            <UseCard icon={<IconForm />}     title="Form templates"    body="Bonafide, RTI, rental agreements. Fill on your phone." />
            <UseCard icon={<IconReport />}   title="Reports &amp; projects" body="High-volume dissertations and project reports." />
            <UseCard icon={<IconId />}       title="ID reprints"       body="Save your Aadhaar or marksheet once. Reprint anytime." />
            <UseCard icon={<IconResume />}   title="Resumes"           body="Freshly printed resumes before an interview." />
          </div>
        </section>

        {/* ── Operator section ────────────────────────────────── */}
        <section id="operators" className="max-w-7xl mx-auto px-6 py-24">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div>
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-500/15 border border-brand-500/20 text-brand-400 text-xs font-semibold mb-6 tracking-wider">
                FOR OPERATORS
              </div>
              <h2 className="font-display font-black text-5xl md:text-6xl tracking-tightest leading-[1.05]">
                Own. Place.{" "}
                <span className="bg-gradient-to-r from-brand-400 to-brand-500 bg-clip-text text-transparent">
                  Earn.
                </span>
              </h2>
              <p className="text-slate-300 text-lg mt-6 max-w-md leading-relaxed">
                Place an ASK Kiosk at a high-traffic location and start earning passively.
                We handle the technology, payments and support.
              </p>
              <ul className="space-y-3 mt-8">
                {[
                  "Set your own pricing per page",
                  "Weekly settlement to your bank",
                  "WhatsApp alerts for low paper or downtime",
                  "Revenue dashboard, per-kiosk reports",
                  "KYC handled via Razorpay Route",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-3 text-slate-200">
                    <span className="w-5 h-5 rounded-full bg-brand-500/15 text-brand-400 flex items-center justify-center shrink-0">
                      <IconCheck />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="flex items-center gap-4 mt-10">
                <Link to="/operator/signup" className="btn btn-brand">
                  Become an operator
                </Link>
                <Link to="/operator/login" className="text-sm text-slate-300 hover:text-white underline underline-offset-4">
                  Already an operator?
                </Link>
              </div>
            </div>

            {/* Value proposition panels */}
            <div className="grid grid-cols-2 gap-4">
              <ValueCard title="Passive income" body="Set it up once. Earn from location traffic." accent />
              <ValueCard title="Quick setup"    body="Under a day from signup to first customer." />
              <ValueCard title="You control"    body="Set your prices, manage kiosks, own the data." />
              <ValueCard title="We support"     body="WhatsApp alerts and uptime monitoring." />
            </div>
          </div>
        </section>

        {/* ── FAQ ─────────────────────────────────────────────── */}
        <section className="max-w-4xl mx-auto px-6 py-24">
          <div className="text-center mb-12">
            <h2 className="font-display font-black text-4xl md:text-5xl tracking-tightest">
              Questions
            </h2>
            <p className="text-slate-400 mt-4">Short answers.</p>
          </div>

          <div className="space-y-3">
            {[
              {
                q: "Do I need to install an app?",
                a: "No. The kiosk shows a QR. Scan it with your phone camera and the upload page opens in your browser. Works on any smartphone.",
              },
              {
                q: "What if the print fails halfway?",
                a: "The kiosk reports back to our system. If the print doesn't complete, you get an automatic refund to the same UPI or card within 24 hours. No support ticket needed.",
              },
              {
                q: "Can I use my code at a different kiosk?",
                a: "Yes. Codes work across all kiosks of the same operator. Upload from home, collect on your way to the office.",
              },
              {
                q: "Where is the nearest kiosk?",
                a: (
                  <>
                    Check the <Link to="/find" className="text-brand-400 underline underline-offset-4">kiosk map</Link>. We&apos;re rolling out across major Indian cities.
                  </>
                ),
              },
              {
                q: "I run a shop. How do I become an operator?",
                a: "Sign up on the operator portal, submit KYC, and get your first kiosk running in a day. You set your own rates and receive weekly settlements.",
              },
            ].map((item) => (
              <details
                key={item.q}
                className="group bg-navy-soft border border-navy-line rounded-xl px-6 py-5 cursor-pointer"
              >
                <summary className="flex items-center justify-between gap-6 list-none">
                  <span className="font-semibold text-lg">{item.q}</span>
                  <span className="text-brand-400 text-2xl group-open:rotate-45 transition-transform shrink-0 leading-none">
                    +
                  </span>
                </summary>
                <div className="text-slate-300 mt-4 leading-relaxed">
                  {item.a}
                </div>
              </details>
            ))}
          </div>
        </section>

        {/* ── Final CTA ───────────────────────────────────────── */}
        <section className="max-w-4xl mx-auto px-6 py-24 text-center">
          <h2 className="font-display font-black text-5xl md:text-6xl tracking-tightest">
            Ready to{" "}
            <span className="bg-gradient-to-r from-brand-400 to-brand-500 bg-clip-text text-transparent">
              print smarter?
            </span>
          </h2>
          <p className="text-slate-300 text-lg mt-6 max-w-xl mx-auto">
            Find your nearest ASK Kiosk, or apply to run one yourself.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 mt-10">
            <Link to="/find" className="btn btn-brand">
              Find a kiosk near me
            </Link>
            <Link to="/operator/signup" className="btn btn-ghost">
              Apply as operator
            </Link>
          </div>
        </section>

        {/* ── Footer ──────────────────────────────────────────── */}
        <footer className="border-t border-navy-line">
          <div className="max-w-7xl mx-auto px-6 py-12 grid md:grid-cols-4 gap-10">
            <div>
              <Logo />
              <p className="text-slate-400 text-xs mt-4 leading-relaxed">
                Self-service print stations across India. Scan, upload, pay, print. No app, no queue.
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
                ["Become an operator", "/operator/signup"],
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
          <div className="border-t border-navy-line">
            <div className="max-w-7xl mx-auto px-6 py-6 flex items-center justify-between text-xs text-slate-500">
              <span>© 2026 ASK Kiosk. All rights reserved.</span>
              <span>Self-Service Print Stations</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────── */
/* Reusable pieces                                              */
/* ─────────────────────────────────────────────────────────── */

function Logo() {
  return (
    <Link to="/" className="inline-block">
      <div className="flex items-baseline gap-1.5">
        <span className="font-black text-2xl tracking-tightest text-white">ASK</span>
        <span className="font-light text-2xl tracking-tight text-slate-300">Kiosk</span>
      </div>
      <div className="h-[3px] w-10 bg-gradient-to-r from-brand-400 to-brand-600 mt-1 rounded-full" />
    </Link>
  );
}

function FeatureTile({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="bg-navy-soft border border-navy-line rounded-2xl p-5">
      <div className="w-10 h-10 rounded-lg bg-brand-500/10 text-brand-400 flex items-center justify-center mb-4">
        {icon}
      </div>
      <div className="font-bold text-sm" dangerouslySetInnerHTML={{ __html: title }} />
      <div className="text-xs text-slate-400 mt-1" dangerouslySetInnerHTML={{ __html: body }} />
    </div>
  );
}

function StepCard({ n, icon, title, body }: { n: string; icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="bg-navy-soft border border-navy-line rounded-2xl p-6 relative">
      <div className="absolute -top-3 left-6 bg-brand-500 text-white text-xs font-bold px-3 py-1 rounded-full">
        {n}
      </div>
      <div className="w-12 h-12 rounded-xl bg-brand-500/10 text-brand-400 flex items-center justify-center mb-4 mt-2">
        {icon}
      </div>
      <div className="font-bold text-xl mb-2">{title}</div>
      <div className="text-sm text-slate-400 leading-relaxed">{body}</div>
    </div>
  );
}

function UseCard({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="bg-navy-soft border border-navy-line rounded-xl p-5 hover:border-brand-500/50 transition-colors">
      <div className="w-10 h-10 rounded-lg bg-brand-500/10 text-brand-400 flex items-center justify-center mb-3">
        {icon}
      </div>
      <div className="font-bold" dangerouslySetInnerHTML={{ __html: title }} />
      <div className="text-sm text-slate-400 mt-1" dangerouslySetInnerHTML={{ __html: body }} />
    </div>
  );
}

function ValueCard({ title, body, accent }: { title: string; body: string; accent?: boolean }) {
  return (
    <div className={
      "rounded-2xl p-5 border " +
      (accent
        ? "bg-gradient-to-br from-brand-500 to-brand-700 border-brand-400 text-white"
        : "bg-navy-soft border-navy-line text-white")
    }>
      <div className={"text-sm font-bold mb-2 " + (accent ? "text-white" : "text-brand-400")}>
        {title}
      </div>
      <div className={"text-xs leading-relaxed " + (accent ? "text-white/90" : "text-slate-400")}>
        {body}
      </div>
    </div>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <div className="text-xs tracking-widest text-slate-500 font-semibold mb-4 uppercase">
        {title}
      </div>
      <ul className="space-y-2 text-sm">
        {links.map(([label, href]) => (
          <li key={label}>
            {href.startsWith("/") ? (
              <Link to={href} className="text-slate-300 hover:text-brand-400 transition-colors">{label}</Link>
            ) : (
              <a href={href} className="text-slate-300 hover:text-brand-400 transition-colors">{label}</a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────── */
/* Hero kiosk visual (SVG only — no emoji)                      */
/* ─────────────────────────────────────────────────────────── */

function KioskVisual() {
  return (
    <div className="relative">
      <div className="aspect-[4/5] bg-gradient-to-br from-navy-soft to-brand-900 rounded-3xl border border-navy-line overflow-hidden relative flex items-center justify-center">
        {/* Kiosk illustration */}
        <div className="relative z-10 w-56 bg-slate-800 rounded-2xl border-4 border-slate-700 p-4 shadow-2xl">
          {/* Screen */}
          <div className="bg-white rounded-lg p-4 text-ink mb-3">
            <div className="text-center mb-3">
              <div className="font-black text-lg">
                ASK <span className="font-light text-brand-500">Kiosk</span>
              </div>
              <div className="h-0.5 w-8 bg-brand-500 mx-auto mt-1" />
            </div>
            <div className="text-[9px] font-semibold text-center mb-2">Scan QR to Start</div>
            <div className="w-full aspect-square bg-ink rounded p-1.5 mb-2">
              {/* Faux QR */}
              <div className="w-full h-full bg-white grid grid-cols-8 gap-[1px]">
                {Array.from({ length: 64 }).map((_, i) => {
                  const on = ((i * 73) % 7) < 3;
                  return <div key={i} className={on ? "bg-ink" : ""} />;
                })}
              </div>
            </div>
            <div className="text-[8px] text-center text-ink-muted">or</div>
            <div className="text-[9px] font-semibold text-center mt-1">Enter 6-digit code</div>
            <div className="flex justify-center gap-0.5 mt-1">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="w-3 h-4 border border-slate-300 rounded-sm" />
              ))}
            </div>
          </div>
          {/* Body with ASK Kiosk label */}
          <div className="text-center">
            <div className="font-black text-white text-sm">ASK</div>
            <div className="font-light text-slate-400 text-xs -mt-1">Kiosk</div>
            <div className="h-0.5 w-6 bg-brand-500 mx-auto mt-1" />
          </div>
          {/* Print slot */}
          <div className="mt-3 h-2 bg-slate-900 rounded-full" />
        </div>

        {/* Floating flow chips */}
        <div className="absolute right-4 top-10 bg-navy-soft/90 backdrop-blur border border-navy-line rounded-xl p-3 space-y-2.5 text-xs">
          <div className="text-brand-400 font-bold text-[10px] tracking-widest">LIVE FLOW</div>
          <FlowRow icon={<IconScan />}   label="Scan" />
          <FlowRow icon={<IconUpload />} label="Upload" />
          <FlowRow icon={<IconCard />}   label="Pay" />
          <FlowRow icon={<IconPrint />}  label="Print" />
        </div>

        {/* Bottom glow ring */}
        <div className="absolute inset-x-8 bottom-6 h-24 bg-gradient-to-t from-brand-500/40 to-transparent blur-2xl" />
      </div>
    </div>
  );
}

function FlowRow({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2 text-white">
      <span className="text-brand-400">{icon}</span>
      <span className="font-medium">{label}</span>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────── */
/* Icon system (Lucide-style, 1.75 stroke)                      */
/* ─────────────────────────────────────────────────────────── */

type IProps = { className?: string };
const sw = 1.75;

function Svg({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <svg
      width="20" height="20" viewBox="0 0 24 24"
      fill="none" stroke="currentColor"
      strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

function IconCheck({ className }: IProps = {}) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className={className ?? "text-current"}>
      <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function IconClock(p: IProps = {})   { return <Svg {...p}><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></Svg>; }
function IconShield(p: IProps = {})  { return <Svg {...p}><path d="M12 3l8 3v6c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V6l8-3z"/><path d="M9.5 12l2 2 3.5-3.5"/></Svg>; }
function IconRefresh(p: IProps = {}) { return <Svg {...p}><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/></Svg>; }
function IconLocation(p: IProps = {}){ return <Svg {...p}><path d="M12 22s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></Svg>; }
function IconScan(p: IProps = {})    { return <Svg {...p}><path d="M4 8V5a1 1 0 0 1 1-1h3"/><path d="M20 8V5a1 1 0 0 0-1-1h-3"/><path d="M4 16v3a1 1 0 0 0 1 1h3"/><path d="M20 16v3a1 1 0 0 1-1 1h-3"/><path d="M4 12h16"/></Svg>; }
function IconUpload(p: IProps = {})  { return <Svg {...p}><path d="M12 15V4"/><path d="M8 8l4-4 4 4"/><path d="M20 15v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-4"/></Svg>; }
function IconCard(p: IProps = {})    { return <Svg {...p}><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/><path d="M7 15h3"/></Svg>; }
function IconPrint(p: IProps = {})   { return <Svg {...p}><path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="1.5"/><rect x="7" y="14" width="10" height="6" rx="1"/><circle cx="17" cy="12" r=".6" fill="currentColor"/></Svg>; }
function IconDoc(p: IProps = {})     { return <Svg {...p}><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/></Svg>; }
function IconPhoto(p: IProps = {})   { return <Svg {...p}><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5L5 20"/></Svg>; }
function IconForm(p: IProps = {})    { return <Svg {...p}><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h6"/><path d="M9 11h6"/><path d="M9 15h4"/></Svg>; }
function IconReport(p: IProps = {})  { return <Svg {...p}><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 12v4"/><path d="M12 9v7"/><path d="M16 14v2"/></Svg>; }
function IconId(p: IProps = {})      { return <Svg {...p}><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="12" r="2.5"/><path d="M14 10h5"/><path d="M14 14h4"/></Svg>; }
function IconResume(p: IProps = {})  { return <Svg {...p}><path d="M6 3h9l4 4v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><circle cx="12" cy="11" r="2"/><path d="M8 17c0-2 1.5-3 4-3s4 1 4 3"/></Svg>; }
