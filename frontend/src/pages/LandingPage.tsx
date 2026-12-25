import { Link } from "react-router-dom";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-900 to-slate-900 text-white">
      {/* Nav */}
      <nav className="max-w-7xl mx-auto px-6 py-6 flex items-center justify-between">
        <div className="text-2xl font-extrabold tracking-tight">
          ASK <span className="text-brand-500">Kiosk</span>
        </div>
        <div className="hidden md:flex items-center gap-8 text-sm">
          <a href="#how" className="hover:text-brand-500">How it works</a>
          <a href="#features" className="hover:text-brand-500">Features</a>
          <a href="#operators" className="hover:text-brand-500">For operators</a>
          <Link to="/find" className="hover:text-brand-500">Find a kiosk</Link>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/account/login" className="text-sm hover:text-brand-500">Customer login</Link>
          <Link to="/operator/login" className="btn btn-brand text-sm">Operator Login →</Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-6 pt-12 pb-20 grid md:grid-cols-2 gap-12 items-center">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-500/15 text-brand-500 text-xs font-semibold mb-5">
            ⚡ SELF-SERVICE PRINT STATIONS
          </div>
          <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight leading-tight">
            Print Smarter.<br />
            <span className="bg-gradient-to-r from-brand-500 to-blue-400 bg-clip-text text-transparent">
              Skip the Queue.
            </span>
          </h1>
          <p className="text-slate-300 mt-6 text-lg max-w-lg">
            Scan, upload, pay and print in less than a minute. Any document. Any time. Any kiosk.
          </p>
          <div className="flex items-center gap-6 mt-6 text-sm text-slate-400">
            <span>📱 No app</span>
            <span>🔐 Secure payments</span>
            <span>⚡ Under 60 seconds</span>
          </div>
          <div className="flex items-center gap-4 mt-8">
            <Link to="/operator/signup" className="btn btn-brand">Become an operator →</Link>
            <Link to="/find" className="btn btn-ghost text-white border-white/20 hover:bg-white/10">
              Find a kiosk near me
            </Link>
          </div>
        </div>

        {/* Visual */}
        <div className="relative">
          <div className="aspect-[3/4] bg-gradient-to-br from-slate-800 to-slate-900 rounded-3xl flex items-center justify-center border border-white/5">
            <div className="text-9xl">🖨️</div>
          </div>
          <div className="absolute -right-4 top-10 bg-slate-900/80 backdrop-blur rounded-xl p-4 border border-white/10 min-w-[200px]">
            <div className="text-xs text-brand-500 font-semibold mb-2">LIVE FLOW</div>
            <div className="space-y-2 text-sm">
              <div>📱 Scan</div>
              <div>📤 Upload</div>
              <div>💳 Pay</div>
              <div>🖨️ Print</div>
            </div>
          </div>
        </div>
      </section>

      {/* Unique features strip */}
      <section id="features" className="bg-white text-slate-900 py-16">
        <div className="max-w-7xl mx-auto px-6">
          <h2 className="text-3xl font-bold text-center mb-3">What makes us different</h2>
          <p className="text-center text-slate-500 mb-12">Not another photocopy shop. A print network built for India.</p>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { emoji: "📍", title: "Print here, collect anywhere", body: "Upload from your phone at home, pick up at any ASK Kiosk on your route. Codes work across all our kiosks." },
              { emoji: "📚", title: "Saved documents", body: "Upload your Aadhar, marksheet, PAN once. Reprint with one tap forever. Encrypted, private." },
              { emoji: "📋", title: "Indian form templates", body: "Bonafide certificates, RTI applications, rental agreements. Fill on phone, print at kiosk." },
              { emoji: "📸", title: "Photo printing presets", body: "Passport, stamp, PAN card sizes. Auto-cropped, arranged per sheet. ₹20-30 per set." },
              { emoji: "📊", title: "Live kiosk status", body: "See which kiosks have paper, which are online, queue length. Pick the right one before you walk over." },
              { emoji: "⏱️", title: "Smart queue", body: "Walk up, see your position and estimated time. No more waiting blindly." },
            ].map((f) => (
              <div key={f.title} className="border border-slate-200 rounded-2xl p-6 hover:border-brand-500 transition-colors">
                <div className="text-3xl mb-3">{f.emoji}</div>
                <div className="font-bold text-lg mb-2">{f.title}</div>
                <div className="text-slate-600 text-sm">{f.body}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="py-20">
        <div className="max-w-7xl mx-auto px-6">
          <h2 className="text-3xl font-bold text-center mb-3">How it works</h2>
          <p className="text-center text-slate-400 mb-12">Four steps. About 60 seconds.</p>
          <div className="grid md:grid-cols-4 gap-6">
            {[
              { step: "01", title: "Scan", body: "Scan the QR on any kiosk with your phone camera." },
              { step: "02", title: "Upload", body: "Pick your file, choose copies, color, sides." },
              { step: "03", title: "Pay", body: "UPI, card, or wallet. Get a 6-digit code." },
              { step: "04", title: "Print", body: "Enter the code on the kiosk. Collect your prints." },
            ].map((s) => (
              <div key={s.step} className="bg-white/5 backdrop-blur rounded-2xl p-6 border border-white/10">
                <div className="text-brand-500 font-bold text-sm mb-3">{s.step}</div>
                <div className="font-bold text-xl mb-2">{s.title}</div>
                <div className="text-slate-400 text-sm">{s.body}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Operator section */}
      <section id="operators" className="bg-white text-slate-900 py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-500/10 text-brand-600 text-xs font-semibold mb-5">
                FOR OPERATORS
              </div>
              <h2 className="text-4xl font-extrabold tracking-tight mb-4">
                Own. Place. <span className="text-brand-500">Earn.</span>
              </h2>
              <p className="text-slate-600 text-lg mb-6">
                Place an ASK Kiosk at any high-traffic location. Set your prices. We handle the technology, payments and settlement.
              </p>
              <div className="space-y-3 mb-8">
                {[
                  "Set your own pricing per page",
                  "Weekly settlement to your bank",
                  "WhatsApp alerts for low paper, downtime",
                  "Revenue dashboard, per-kiosk reports",
                  "KYC handled via Razorpay Route",
                ].map((item) => (
                  <div key={item} className="flex items-center gap-3">
                    <div className="w-5 h-5 rounded-full bg-green-100 text-green-700 flex items-center justify-center text-xs font-bold">✓</div>
                    <div>{item}</div>
                  </div>
                ))}
              </div>
              <Link to="/operator/signup" className="btn btn-brand">
                Sign up as an operator →
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="card bg-gradient-to-br from-brand-500 to-blue-600 text-white">
                <div className="text-xs opacity-80">Average operator</div>
                <div className="text-3xl font-bold mt-2">₹8,000</div>
                <div className="text-sm opacity-80 mt-1">per kiosk, monthly</div>
              </div>
              <div className="card">
                <div className="text-xs text-slate-500">Setup time</div>
                <div className="text-3xl font-bold mt-2">1 day</div>
                <div className="text-sm text-slate-500 mt-1">to go live</div>
              </div>
              <div className="card">
                <div className="text-xs text-slate-500">Platform fee</div>
                <div className="text-3xl font-bold mt-2">15%</div>
                <div className="text-sm text-slate-500 mt-1">on each transaction</div>
              </div>
              <div className="card">
                <div className="text-xs text-slate-500">Support</div>
                <div className="text-3xl font-bold mt-2">24/7</div>
                <div className="text-sm text-slate-500 mt-1">WhatsApp alerts</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 text-center text-sm text-slate-500">
        <div className="mb-2">© 2026 ASK Kiosk. All rights reserved.</div>
        <div className="flex items-center justify-center gap-6">
          <Link to="/find">Find a kiosk</Link>
          <Link to="/templates">Templates</Link>
          <Link to="/operator/login">Operator login</Link>
          <Link to="/platform/login" className="opacity-50">Platform</Link>
        </div>
      </footer>
    </div>
  );
}
