import { useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useNavigate } from "react-router-dom";
import {
  operatorMe, operatorKiosks, operatorAddKiosk, operatorRefillPaper, operatorSetPaper,
  operatorPricing, operatorUpdatePricing, operatorRevenue, operatorPayouts,
  operatorStaff, operatorAddStaff, operatorAlerts, operatorKycSubmit, setToken,
  operatorUpdate, operatorBankSetup, operatorRotateKey,
  operatorJobs, operatorSimulateJob,
} from "../../lib/api";
import { QRCodeSVG } from "qrcode.react";
import OperatorOnboarding from "./Onboarding";

function Shell({ children }: { children: React.ReactNode }) {
  const nav = useNavigate();
  const [me, setMe] = useState<any>(null);
  useEffect(() => { operatorMe().then(r => setMe(r.operator)).catch(() => nav("/operator/login")); }, []);

  const logout = () => {
    setToken(null);
    localStorage.removeItem("ak:role");
    nav("/operator/login");
  };

  const tabs = [
    { to: "/operator", label: "Overview", end: true },
    { to: "/operator/start", label: "Get Started" },
    { to: "/operator/kiosks", label: "Kiosks" },
    { to: "/operator/jobs", label: "Jobs" },
    { to: "/operator/pricing", label: "Pricing" },
    { to: "/operator/revenue", label: "Revenue" },
    { to: "/operator/payouts", label: "Payouts" },
    { to: "/operator/bank", label: "Bank" },
    { to: "/operator/staff", label: "Staff" },
    { to: "/operator/alerts", label: "Alerts" },
    { to: "/operator/settings", label: "Settings" },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <div className="text-xl font-extrabold">ASK <span className="text-brand-500">Kiosk</span></div>
            <div className="text-sm text-slate-500">{me?.businessName}</div>
          </div>
          <div className="flex items-center gap-4">
            {me?.kycStatus === "PENDING" && (
              <span className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded font-semibold">KYC PENDING</span>
            )}
            {me?.kycStatus === "APPROVED" && (
              <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded font-semibold">LIVE</span>
            )}
            <button className="text-sm text-slate-500 hover:text-slate-900" onClick={logout}>Log out</button>
          </div>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-6 py-6 flex gap-6">
        <aside className="w-48 shrink-0 space-y-1">
          {tabs.map(t => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                "block px-3 py-2 rounded-lg text-sm " +
                (isActive ? "bg-slate-900 text-white font-semibold" : "text-slate-600 hover:bg-slate-100")
              }
            >{t.label}</NavLink>
          ))}
        </aside>
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}

function Overview() {
  const [me, setMe] = useState<any>(null);
  const [rev, setRev] = useState<any>(null);
  const [kiosks, setKiosks] = useState<any[]>([]);
  useEffect(() => {
    operatorMe().then(r => setMe(r.operator));
    operatorRevenue("today").then(setRev);
    operatorKiosks().then(r => setKiosks(r.kiosks));
  }, []);
  return (
    <div className="space-y-6">
      {me?.kycStatus !== "APPROVED" && (
        <div className="card bg-amber-50 border border-amber-200">
          <div className="flex items-start gap-3">
            <div className="text-3xl">⚠️</div>
            <div className="flex-1">
              <div className="font-bold">Complete KYC to go live</div>
              <div className="text-slate-600 text-sm mt-1">
                Submit PAN + address in Settings, then submit for KYC review. Payments won't be collected until approved.
              </div>
              <Link to="/operator/settings" className="btn btn-primary mt-3 text-sm">Complete Settings →</Link>
            </div>
          </div>
        </div>
      )}
      <div className="grid md:grid-cols-4 gap-4">
        <div className="card">
          <div className="text-xs text-slate-500 uppercase">Today's gross</div>
          <div className="text-3xl font-bold mt-2">₹{rev?.gross?.toFixed(0) || 0}</div>
          <div className="text-xs text-slate-500 mt-1">{rev?.jobCount || 0} jobs</div>
        </div>
        <div className="card">
          <div className="text-xs text-slate-500 uppercase">Your share</div>
          <div className="text-3xl font-bold mt-2 text-green-600">₹{rev?.net?.toFixed(0) || 0}</div>
          <div className="text-xs text-slate-500 mt-1">after platform fee</div>
        </div>
        <div className="card">
          <div className="text-xs text-slate-500 uppercase">Kiosks</div>
          <div className="text-3xl font-bold mt-2">{kiosks.length}</div>
          <div className="text-xs text-slate-500 mt-1">{kiosks.filter(k => k.isOnline).length} online</div>
        </div>
        <div className="card">
          <div className="text-xs text-slate-500 uppercase">Sheets today</div>
          <div className="text-3xl font-bold mt-2">{rev?.sheets || 0}</div>
        </div>
      </div>

      <div className="card">
        <div className="font-bold mb-4">Your kiosks</div>
        {kiosks.length === 0 ? (
          <div className="text-slate-500 text-sm">No kiosks yet. <Link to="/operator/kiosks" className="text-brand-600 font-semibold">Add one →</Link></div>
        ) : (
          <div className="space-y-2">
            {kiosks.map(k => (
              <div key={k.id} className="flex items-center justify-between py-2 border-b last:border-0">
                <div>
                  <div className="font-semibold">{k.name}</div>
                  <div className="text-xs text-slate-500">{k.locationName} · {k.city}</div>
                </div>
                <div className="flex items-center gap-3">
                  {k.paper?.enabled && (
                    <span className="text-sm text-slate-600">{k.paper.available} sheets</span>
                  )}
                  <span className={"text-xs px-2 py-1 rounded font-semibold " +
                    (k.isOnline ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800")}>
                    {k.isOnline ? "ONLINE" : "OFFLINE"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Kiosks() {
  const [list, setList] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: "", locationName: "", address: "", city: "", state: "", pincode: "" });
  const [newKey, setNewKey] = useState<string | null>(null);
  const [newKioskId, setNewKioskId] = useState<string | null>(null);

  const refresh = () => operatorKiosks().then(r => setList(r.kiosks));
  useEffect(() => { refresh(); }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await operatorAddKiosk(form);
    setNewKey(r.kioskKey);
    setNewKioskId(r.kiosk.id);
    setForm({ name: "", locationName: "", address: "", city: "", state: "", pincode: "" });
    refresh();
  };

  const refill = async (id: string) => {
    const sheets = parseInt(prompt("Refill how many sheets?") || "0");
    if (sheets > 0) {
      await operatorRefillPaper(id, sheets);
      refresh();
    }
  };

  const rotateKey = async (id: string) => {
    if (!confirm("Rotate key? The old key stops working immediately and the Windows agent will go offline until you update start-agent.bat.")) return;
    const r = await operatorRotateKey(id);
    setNewKey(r.kioskKey);
    setNewKioskId(id);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Kiosks</h2>
        <button className="btn btn-primary" onClick={() => setShowAdd(!showAdd)}>+ Add Kiosk</button>
      </div>

      {showAdd && (
        <form onSubmit={add} className="card grid md:grid-cols-2 gap-3">
          <input className="border rounded-lg p-3" placeholder="Kiosk name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
          <input className="border rounded-lg p-3" placeholder="Location name (e.g. KCP College)" value={form.locationName} onChange={e => setForm({ ...form, locationName: e.target.value })} />
          <input className="border rounded-lg p-3 md:col-span-2" placeholder="Address" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
          <input className="border rounded-lg p-3" placeholder="City" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} />
          <input className="border rounded-lg p-3" placeholder="State" value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} />
          <input className="border rounded-lg p-3" placeholder="Pincode" value={form.pincode} onChange={e => setForm({ ...form, pincode: e.target.value })} />
          <button className="btn btn-primary md:col-span-2">Create Kiosk</button>
        </form>
      )}

      {newKey && newKioskId && (
        <div className="card bg-amber-50 border border-amber-200">
          <div className="font-bold mb-2">🔑 Agent Key (shown once)</div>
          <code className="block bg-white p-3 rounded text-sm mb-3 break-all">{newKey}</code>
          <div className="font-bold mb-2">📱 Kiosk ID (for QR + agent)</div>
          <code className="block bg-white p-3 rounded text-sm mb-3 break-all">{newKioskId}</code>
          <div className="text-sm text-slate-600 mb-3">
            Copy these into your Windows print agent's <code>start-agent.bat</code>. The key is shown ONCE.
          </div>
          <button className="btn btn-primary" onClick={() => { setNewKey(null); setNewKioskId(null); }}>Got it</button>
        </div>
      )}

      {list.map(k => (
        <div key={k.id} className="card">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-lg font-bold">{k.name}</div>
              <div className="text-sm text-slate-500">{k.locationName} · {k.address} · {k.city}</div>
              <div className="mt-2 text-xs">
                <span className={"inline-block px-2 py-1 rounded font-semibold " +
                  (k.isOnline ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800")}>
                  {k.isOnline ? "ONLINE" : "OFFLINE"}
                </span>
              </div>
            </div>
            <div className="bg-white p-2 border rounded-lg">
              <QRCodeSVG value={`${window.location.origin}/print?kiosk=${k.id}`} size={80} />
            </div>
          </div>
          {k.paper?.enabled && (
            <div className="mt-4 bg-slate-50 rounded-lg p-3 flex items-center justify-between">
              <div>
                <div className="font-semibold">Paper: {k.paper.available} / {k.paper.max}</div>
                <div className="text-xs text-slate-500">{k.paper.reserved} reserved for in-flight jobs</div>
              </div>
              <button className="btn btn-ghost" onClick={() => refill(k.id)}>+ Refill</button>
            </div>
          )}
          <div className="mt-3 flex items-center gap-2 text-xs">
            <button className="btn btn-ghost text-xs px-3 py-1" onClick={() => rotateKey(k.id)}>
              🔑 Rotate agent key
            </button>
            <span className="text-slate-400">· Use if the current key leaked or Windows agent needs re-setup</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function Pricing() {
  const [p, setP] = useState<any>(null);
  const [saved, setSaved] = useState(false);
  useEffect(() => { operatorPricing().then(r => setP(r.pricing)); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await operatorUpdatePricing(p);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  if (!p) return <div>Loading...</div>;
  return (
    <form onSubmit={save} className="card max-w-xl">
      <h2 className="text-2xl font-bold mb-4">Pricing</h2>
      <div className="space-y-3">
        {[
          { k: "bwRate", label: "Black & White per page (₹)" },
          { k: "colorRate", label: "Color per page (₹)" },
          { k: "duplexDiscount", label: "Duplex discount per sheet (₹)" },
          { k: "photoRate", label: "Photo print per sheet (₹)" },
          { k: "templateRate", label: "Template print per page (₹)" },
          { k: "minOrder", label: "Minimum order (₹)" },
        ].map(f => (
          <div key={f.k}>
            <label className="text-sm font-semibold">{f.label}</label>
            <input
              type="number"
              step="0.1"
              className="w-full border rounded-lg p-3 mt-1"
              value={p[f.k]}
              onChange={e => setP({ ...p, [f.k]: parseFloat(e.target.value) || 0 })}
            />
          </div>
        ))}
      </div>
      <button className="btn btn-primary mt-4">Save Pricing</button>
      {saved && <div className="text-green-600 text-sm mt-2">Saved ✓</div>}
    </form>
  );
}

function Revenue() {
  const [range, setRange] = useState("today");
  const [rev, setRev] = useState<any>(null);
  useEffect(() => { operatorRevenue(range).then(setRev); }, [range]);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Revenue</h2>
        <select className="border rounded-lg p-2" value={range} onChange={e => setRange(e.target.value)}>
          <option value="today">Today</option>
          <option value="week">Last 7 days</option>
          <option value="month">Last 30 days</option>
          <option value="all">All time</option>
        </select>
      </div>
      <div className="grid md:grid-cols-4 gap-4">
        <div className="card"><div className="text-xs text-slate-500">GROSS</div><div className="text-3xl font-bold mt-2">₹{rev?.gross?.toFixed(0) || 0}</div></div>
        <div className="card"><div className="text-xs text-slate-500">YOUR SHARE</div><div className="text-3xl font-bold mt-2 text-green-600">₹{rev?.net?.toFixed(0) || 0}</div></div>
        <div className="card"><div className="text-xs text-slate-500">PLATFORM FEE</div><div className="text-3xl font-bold mt-2 text-slate-500">₹{rev?.platformFees?.toFixed(0) || 0}</div></div>
        <div className="card"><div className="text-xs text-slate-500">JOBS</div><div className="text-3xl font-bold mt-2">{rev?.jobCount || 0}</div></div>
      </div>
    </div>
  );
}

function BankSetup() {
  const [me, setMe] = useState<any>(null);
  const [form, setForm] = useState<any>({ accountType: "bank_account", accountName: "", accountNumber: "", ifsc: "", upiVpa: "" });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    operatorMe().then(r => {
      setMe(r.operator);
      setForm({
        accountType: r.operator.bankUpiVpa ? "vpa" : "bank_account",
        accountName: r.operator.bankAccountName || "",
        accountNumber: r.operator.bankAccountNumber || "",
        ifsc: r.operator.bankIfsc || "",
        upiVpa: r.operator.bankUpiVpa || "",
      });
    });
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg("");
    try {
      await operatorBankSetup(form);
      setMsg("Bank account linked. Weekly payouts will go here.");
    } catch (e: any) {
      setMsg(e.response?.data?.error || "Failed");
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="card max-w-xl space-y-3">
      <h2 className="text-2xl font-bold">Bank Account for Payouts</h2>
      <div className="text-sm text-slate-500">Weekly settlements (Mondays 2am IST) go to this account via IMPS/NEFT.</div>

      <div className="flex gap-2 mt-2">
        <button type="button" className={"btn " + (form.accountType === "bank_account" ? "btn-primary" : "btn-ghost")}
          onClick={() => setForm({ ...form, accountType: "bank_account" })}>Bank account</button>
        <button type="button" className={"btn " + (form.accountType === "vpa" ? "btn-primary" : "btn-ghost")}
          onClick={() => setForm({ ...form, accountType: "vpa" })}>UPI VPA</button>
      </div>

      {form.accountType === "bank_account" ? (
        <>
          <input className="w-full border rounded-lg p-3" placeholder="Account holder name" value={form.accountName} onChange={e => setForm({ ...form, accountName: e.target.value })} required />
          <input className="w-full border rounded-lg p-3" placeholder="Account number" value={form.accountNumber} onChange={e => setForm({ ...form, accountNumber: e.target.value })} required />
          <input className="w-full border rounded-lg p-3" placeholder="IFSC code" value={form.ifsc} onChange={e => setForm({ ...form, ifsc: e.target.value.toUpperCase() })} required />
        </>
      ) : (
        <input className="w-full border rounded-lg p-3" placeholder="UPI VPA (e.g. you@upi)" value={form.upiVpa} onChange={e => setForm({ ...form, upiVpa: e.target.value })} required />
      )}

      <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Linking..." : "Save & Verify"}</button>
      {msg && <div className="text-sm text-slate-700">{msg}</div>}

      {me?.razorpayxFundAccountId && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-sm text-green-800 mt-4">
          ✓ Fund account linked: {me.razorpayxFundAccountId.slice(0, 20)}...
        </div>
      )}
    </form>
  );
}

function Payouts() {
  const [payouts, setPayouts] = useState<any[]>([]);
  useEffect(() => { operatorPayouts().then(r => setPayouts(r.payouts)); }, []);
  return (
    <div>
      <h2 className="text-2xl font-bold mb-4">Payouts</h2>
      <div className="card">
        {payouts.length === 0 ? (
          <div className="text-slate-500 text-sm">No payouts yet. Weekly payouts run every Monday.</div>
        ) : (
          <table className="w-full text-sm">
            <thead><tr className="text-left border-b"><th className="py-2">Period</th><th>Jobs</th><th>Amount</th><th>Status</th><th>UTR</th></tr></thead>
            <tbody>
              {payouts.map(p => (
                <tr key={p.id} className="border-b">
                  <td className="py-2">{new Date(p.periodStart).toLocaleDateString()} - {new Date(p.periodEnd).toLocaleDateString()}</td>
                  <td>{p.jobCount}</td>
                  <td className="font-semibold">₹{p.netAmount.toFixed(2)}</td>
                  <td><span className={"px-2 py-1 rounded text-xs font-semibold " +
                    (p.status === "paid" ? "bg-green-100 text-green-800" :
                      p.status === "processing" ? "bg-amber-100 text-amber-800" :
                      "bg-slate-100 text-slate-600")
                  }>{p.status}</span></td>
                  <td className="text-xs text-slate-500">{p.utrNumber || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Staff() {
  const [list, setList] = useState<any[]>([]);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "STAFF" });
  const refresh = () => operatorStaff().then(r => setList(r.staff));
  useEffect(() => { refresh(); }, []);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    await operatorAddStaff(form);
    setForm({ name: "", email: "", password: "", role: "STAFF" });
    refresh();
  };
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">Staff</h2>
      <form onSubmit={add} className="card grid md:grid-cols-5 gap-2">
        <input className="border rounded-lg p-3" placeholder="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
        <input className="border rounded-lg p-3" placeholder="Email" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
        <input className="border rounded-lg p-3" placeholder="Password" type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required minLength={8} />
        <select className="border rounded-lg p-3" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
          <option value="STAFF">Staff</option>
          <option value="ACCOUNTANT">Accountant</option>
          <option value="MANAGER">Manager</option>
        </select>
        <button className="btn btn-primary">Add</button>
      </form>
      <div className="card">
        {list.map(s => (
          <div key={s.id} className="py-2 border-b last:border-0 flex items-center justify-between">
            <div>
              <div className="font-semibold">{s.name}</div>
              <div className="text-xs text-slate-500">{s.email} · {s.role}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Alerts() {
  const [list, setList] = useState<any[]>([]);
  useEffect(() => { operatorAlerts().then(r => setList(r.alerts)); }, []);
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">Alerts</h2>
      {list.length === 0 ? (
        <div className="card text-slate-500 text-sm">No alerts. We'll notify you on WhatsApp when something needs your attention.</div>
      ) : (
        list.map(a => (
          <div key={a.id} className={"card " + (a.severity === "CRITICAL" ? "border-l-4 border-red-500" : a.severity === "WARNING" ? "border-l-4 border-amber-500" : "")}>
            <div className="font-bold">{a.title}</div>
            <div className="text-sm text-slate-600 mt-1">{a.body}</div>
            <div className="text-xs text-slate-400 mt-2">{new Date(a.createdAt).toLocaleString()}</div>
          </div>
        ))
      )}
    </div>
  );
}

function Settings() {
  const [me, setMe] = useState<any>(null);
  const [saved, setSaved] = useState(false);
  const [kycSubmitting, setKycSubmitting] = useState(false);
  useEffect(() => { operatorMe().then(r => setMe(r.operator)); }, []);
  if (!me) return <div>Loading...</div>;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await operatorUpdate(me);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const submitKyc = async () => {
    setKycSubmitting(true);
    try {
      await operatorKycSubmit();
      alert("KYC submitted for review");
    } catch (e: any) {
      alert(e.response?.data?.error || "KYC submission failed");
    } finally { setKycSubmitting(false); }
  };

  return (
    <form onSubmit={save} className="card max-w-xl space-y-3">
      <h2 className="text-2xl font-bold">Settings</h2>
      <input className="w-full border rounded-lg p-3" value={me.businessName || ""} onChange={e => setMe({ ...me, businessName: e.target.value })} placeholder="Business name" />
      <input className="w-full border rounded-lg p-3" value={me.contactName || ""} onChange={e => setMe({ ...me, contactName: e.target.value })} placeholder="Your name" />
      <input className="w-full border rounded-lg p-3" value={me.phone || ""} onChange={e => setMe({ ...me, phone: e.target.value })} placeholder="Phone" />
      <input className="w-full border rounded-lg p-3" value={me.addressLine1 || ""} onChange={e => setMe({ ...me, addressLine1: e.target.value })} placeholder="Address line 1" />
      <input className="w-full border rounded-lg p-3" value={me.addressLine2 || ""} onChange={e => setMe({ ...me, addressLine2: e.target.value })} placeholder="Address line 2 (optional)" />
      <div className="grid grid-cols-3 gap-3">
        <input className="border rounded-lg p-3" value={me.city || ""} onChange={e => setMe({ ...me, city: e.target.value })} placeholder="City" />
        <input className="border rounded-lg p-3" value={me.state || ""} onChange={e => setMe({ ...me, state: e.target.value })} placeholder="State" />
        <input className="border rounded-lg p-3" value={me.pincode || ""} onChange={e => setMe({ ...me, pincode: e.target.value })} placeholder="Pincode" />
      </div>
      <input className="w-full border rounded-lg p-3" value={me.panNumber || ""} onChange={e => setMe({ ...me, panNumber: e.target.value })} placeholder="PAN (required for KYC)" />
      <input className="w-full border rounded-lg p-3" value={me.gstNumber || ""} onChange={e => setMe({ ...me, gstNumber: e.target.value })} placeholder="GST (optional)" />
      <input className="w-full border rounded-lg p-3" value={me.brandName || ""} onChange={e => setMe({ ...me, brandName: e.target.value })} placeholder="Brand name (on customer phone)" />
      <button className="btn btn-primary w-full" type="submit">Save</button>
      {saved && <div className="text-green-600 text-sm">Saved ✓</div>}

      <div className="pt-4 border-t mt-4">
        <div className="font-semibold mb-2">KYC Status: <span className={
          me.kycStatus === "APPROVED" ? "text-green-600" :
          me.kycStatus === "REJECTED" ? "text-red-600" :
          "text-amber-600"
        }>{me.kycStatus}</span></div>
        {me.kycStatus !== "APPROVED" && (
          <button type="button" className="btn btn-brand" onClick={submitKyc} disabled={kycSubmitting || !me.panNumber || !me.addressLine1}>
            {kycSubmitting ? "Submitting..." : "Submit KYC for Review"}
          </button>
        )}
        {(!me.panNumber || !me.addressLine1) && (
          <div className="text-xs text-slate-500 mt-2">Fill PAN + address first, save, then submit KYC.</div>
        )}
      </div>
    </form>
  );
}

export default function OperatorDashboard() {
  return (
    <Shell>
      <Routes>
        <Route index element={<Overview />} />
        <Route path="start" element={<OperatorOnboarding />} />
        <Route path="kiosks" element={<Kiosks />} />
        <Route path="jobs" element={<JobsPage />} />
        <Route path="pricing" element={<Pricing />} />
        <Route path="revenue" element={<Revenue />} />
        <Route path="payouts" element={<Payouts />} />
        <Route path="bank" element={<BankSetup />} />
        <Route path="staff" element={<Staff />} />
        <Route path="alerts" element={<Alerts />} />
        <Route path="settings" element={<Settings />} />
      </Routes>
    </Shell>
  );
}

/* ───────────────────────────────────────────────────────────── */
/* Jobs page with Simulate Print Done button (dev/testing)        */
/* ───────────────────────────────────────────────────────────── */

function JobsPage() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("");
  const [busyId, setBusyId] = useState<string>("");

  const reload = () => {
    setLoading(true);
    operatorJobs(filter || undefined)
      .then((r) => setJobs(r.jobs || []))
      .finally(() => setLoading(false));
  };
  useEffect(() => { reload(); /* eslint-disable-next-line */ }, [filter]);

  const simulate = async (id: string, success: boolean) => {
    if (!confirm(success ? "Mark this job as PRINTED_OK?" : "Mark this job as FAILED_REFUNDED?")) return;
    setBusyId(id);
    try {
      await operatorSimulateJob(id, success);
      reload();
    } catch (e: any) {
      alert(e?.response?.data?.error || "Failed");
    } finally {
      setBusyId("");
    }
  };

  const stateColor = (s: string) =>
    s === "PRINTED_OK"       ? "bg-green-100 text-green-800" :
    s === "FAILED_REFUNDED"  ? "bg-red-100 text-red-800" :
    s === "PRINTING"         ? "bg-blue-100 text-blue-800" :
    s === "QUEUED"           ? "bg-indigo-100 text-indigo-800" :
    s === "CODE_ISSUED"      ? "bg-amber-100 text-amber-800" :
    s === "PAID"             ? "bg-amber-100 text-amber-800" :
    s === "CREATED"          ? "bg-slate-100 text-slate-800" :
    s === "EXPIRED"          ? "bg-slate-200 text-slate-700" :
                               "bg-slate-100 text-slate-800";

  return (
    <div className="space-y-4 w-full">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Jobs</h2>
        <div className="flex items-center gap-2">
          <select
            className="border rounded-lg px-3 py-2 text-sm"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All states</option>
            <option value="CREATED">Created</option>
            <option value="PAID">Paid</option>
            <option value="CODE_ISSUED">Code issued</option>
            <option value="QUEUED">Queued</option>
            <option value="PRINTING">Printing</option>
            <option value="PRINTED_OK">Printed OK</option>
            <option value="FAILED_REFUNDED">Failed / refunded</option>
            <option value="EXPIRED">Expired</option>
          </select>
          <button className="btn btn-ghost-light text-sm" onClick={reload}>Refresh</button>
        </div>
      </div>

      {loading && <div className="card">Loading…</div>}
      {!loading && jobs.length === 0 && (
        <div className="card text-slate-500">No jobs yet. Scan the kiosk QR from your phone to create one.</div>
      )}

      <div className="space-y-3">
        {jobs.map((j) => {
          const canSimulate = ["PRINTING", "QUEUED", "CODE_ISSUED"].includes(j.state);
          return (
            <div key={j.id} className="card">
              <div className="flex items-start justify-between gap-6">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-xs px-2 py-1 rounded font-semibold ${stateColor(j.state)}`}>
                      {j.state}
                    </span>
                    <span className="text-xs text-slate-500">
                      {new Date(j.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="font-semibold truncate">{j.originalName || j.kind}</div>
                  <div className="text-xs text-slate-500 mt-1 font-mono truncate">
                    {j.id}
                  </div>
                  <div className="text-sm text-slate-600 mt-2 flex flex-wrap gap-x-5 gap-y-1">
                    <span>{j.kiosk?.name || "—"}</span>
                    <span>{j.mode} · {j.copies}× · {j.doubleSided ? "duplex" : "simplex"}</span>
                    <span>{j.sheetCount} sheet{j.sheetCount === 1 ? "" : "s"}</span>
                    <span>₹{(j.payment?.amount ?? 0).toFixed?.(2) ?? j.payment?.amount ?? "—"}</span>
                    {j.pickupCode && <span>Code: <span className="font-mono">{j.pickupCode}</span></span>}
                  </div>
                </div>

                <div className="flex flex-col gap-2 shrink-0">
                  {canSimulate && (
                    <>
                      <button
                        className="btn btn-brand text-sm whitespace-nowrap"
                        disabled={busyId === j.id}
                        onClick={() => simulate(j.id, true)}
                      >
                        {busyId === j.id ? "Working…" : "Simulate Print Done"}
                      </button>
                      <button
                        className="text-xs text-red-600 hover:underline"
                        disabled={busyId === j.id}
                        onClick={() => simulate(j.id, false)}
                      >
                        Simulate failure
                      </button>
                    </>
                  )}
                  {j.state === "PRINTED_OK" && (
                    <a
                      className="btn btn-ghost-light text-sm whitespace-nowrap"
                      href={`${(import.meta.env.VITE_API_BASE_URL || "")}/api/jobs/${j.id}/invoice`}
                      target="_blank" rel="noreferrer"
                    >
                      Invoice PDF
                    </a>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="text-xs text-slate-400 pt-2">
        "Simulate Print Done" bypasses the printer agent. Use it for testing without hardware.
        In production the real agent on the kiosk PC reports the result automatically.
      </div>
    </div>
  );
}
