import { useEffect, useState } from "react";
import { NavLink, Route, Routes, useNavigate } from "react-router-dom";
import { platformOperators, platformKycUpdate, platformStats, setToken, platformTemplates, platformUploadTemplate, platformDeleteTemplate } from "../../lib/api";

function Shell({ children }: { children: React.ReactNode }) {
  const nav = useNavigate();
  const logout = () => {
    setToken(null);
    nav("/platform/login");
  };
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <div className="text-xl font-extrabold">ASK <span className="text-brand-500">Kiosk</span> <span className="text-xs text-slate-400 ml-2">PLATFORM</span></div>
          </div>
          <button className="text-sm text-slate-300" onClick={logout}>Log out</button>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-6 py-6 flex gap-6">
        <aside className="w-48 shrink-0 space-y-1">
          {[
            { to: "/platform", label: "Overview", end: true },
            { to: "/platform/operators", label: "Operators" },
            { to: "/platform/kyc", label: "KYC Queue" },
            { to: "/platform/templates", label: "Templates" },
          ].map(t => (
            <NavLink key={t.to} to={t.to} end={t.end}
              className={({ isActive }) =>
                "block px-3 py-2 rounded-lg text-sm " +
                (isActive ? "bg-slate-900 text-white font-semibold" : "text-slate-600 hover:bg-slate-100")
              }
            >{t.label}</NavLink>
          ))}
        </aside>
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}

function Overview() {
  const [stats, setStats] = useState<any>(null);
  const [range, setRange] = useState("month");
  useEffect(() => { platformStats(range).then(setStats); }, [range]);
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">Platform Overview</h2>
        <select className="border rounded-lg p-2" value={range} onChange={e => setRange(e.target.value)}>
          <option value="today">Today</option>
          <option value="week">Last 7 days</option>
          <option value="month">Last 30 days</option>
          <option value="all">All time</option>
        </select>
      </div>
      <div className="grid md:grid-cols-4 gap-4">
        <div className="card"><div className="text-xs text-slate-500">OPERATORS</div><div className="text-3xl font-bold mt-2">{stats?.operators || 0}</div></div>
        <div className="card"><div className="text-xs text-slate-500">ACTIVE KIOSKS</div><div className="text-3xl font-bold mt-2">{stats?.kiosks || 0}</div></div>
        <div className="card"><div className="text-xs text-slate-500">GROSS REVENUE</div><div className="text-3xl font-bold mt-2">₹{stats?.grossRevenue?.toFixed(0) || 0}</div></div>
        <div className="card"><div className="text-xs text-slate-500">PLATFORM INCOME</div><div className="text-3xl font-bold mt-2 text-green-600">₹{stats?.platformRevenue?.toFixed(0) || 0}</div></div>
        <div className="card"><div className="text-xs text-slate-500">JOBS</div><div className="text-3xl font-bold mt-2">{stats?.jobsInRange || 0}</div></div>
        <div className="card"><div className="text-xs text-slate-500">SHEETS PRINTED</div><div className="text-3xl font-bold mt-2">{stats?.sheetsPrinted || 0}</div></div>
      </div>
    </div>
  );
}

function Operators() {
  const [list, setList] = useState<any[]>([]);
  useEffect(() => { platformOperators().then(r => setList(r.operators)); }, []);
  return (
    <div>
      <h2 className="text-2xl font-bold mb-4">Operators</h2>
      <div className="card">
        <table className="w-full text-sm">
          <thead><tr className="text-left border-b"><th className="py-2">Business</th><th>Contact</th><th>KYC</th><th>Kiosks</th><th>Jobs</th></tr></thead>
          <tbody>
            {list.map(o => (
              <tr key={o.id} className="border-b">
                <td className="py-2 font-semibold">{o.businessName}</td>
                <td>{o.email}<br /><span className="text-xs text-slate-500">{o.phone}</span></td>
                <td><span className={"text-xs px-2 py-1 rounded font-semibold " +
                  (o.kycStatus === "APPROVED" ? "bg-green-100 text-green-800" :
                   o.kycStatus === "REJECTED" ? "bg-red-100 text-red-800" :
                   "bg-amber-100 text-amber-800")
                }>{o.kycStatus}</span></td>
                <td>{o._count?.kiosks || 0}</td>
                <td>{o._count?.jobs || 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function KycQueue() {
  const [list, setList] = useState<any[]>([]);
  const refresh = () => platformOperators("PENDING").then(r => setList(r.operators));
  useEffect(() => { refresh(); }, []);

  const act = async (id: string, status: "APPROVED" | "REJECTED") => {
    const notes = status === "REJECTED" ? (prompt("Rejection reason") || "") : "";
    await platformKycUpdate(id, status, notes);
    refresh();
  };

  return (
    <div>
      <h2 className="text-2xl font-bold mb-4">KYC Review Queue</h2>
      {list.length === 0 ? (
        <div className="card text-slate-500 text-sm">No pending KYC reviews.</div>
      ) : list.map(o => (
        <div key={o.id} className="card mb-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="font-bold text-lg">{o.businessName}</div>
              <div className="text-sm text-slate-600">{o.contactName} · {o.email} · {o.phone}</div>
              <div className="text-sm text-slate-600 mt-2">
                PAN: {o.panNumber || "—"} · GST: {o.gstNumber || "—"}<br />
                {o.addressLine1}, {o.city}, {o.state} - {o.pincode}
              </div>
              <div className="text-xs text-slate-400 mt-1">Razorpay account: {o.razorpayAccountId || "not linked"}</div>
            </div>
            <div className="flex gap-2">
              <button className="btn btn-primary" onClick={() => act(o.id, "APPROVED")}>Approve</button>
              <button className="btn btn-ghost text-red-600" onClick={() => act(o.id, "REJECTED")}>Reject</button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function Templates() {
  const [list, setList] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({
    name: "", category: "government", description: "",
    language: "en", pageCount: 1,
    fieldsJson: '[\n  { "name": "fullName", "label": "Full Name", "type": "text", "required": true, "x": 150, "y": 700, "page": 1 }\n]',
  });
  const [pdf, setPdf] = useState<File | null>(null);

  const refresh = () => platformTemplates().then(r => setList(r.templates));
  useEffect(() => { refresh(); }, []);

  const upload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdf) { setMsg("PDF required"); return; }
    try { JSON.parse(form.fieldsJson); } catch { setMsg("Invalid JSON in fields"); return; }
    setBusy(true); setMsg("");
    try {
      const fd = new FormData();
      fd.append("pdf", pdf);
      fd.append("name", form.name);
      fd.append("category", form.category);
      fd.append("description", form.description);
      fd.append("language", form.language);
      fd.append("pageCount", String(form.pageCount));
      fd.append("fieldsJson", form.fieldsJson);
      await platformUploadTemplate(fd);
      setShowAdd(false);
      setPdf(null);
      setForm({ ...form, name: "", description: "" });
      refresh();
    } catch (e: any) {
      setMsg(e.response?.data?.error || "Upload failed");
    } finally { setBusy(false); }
  };

  const remove = async (id: string) => {
    if (!confirm("Deactivate this template?")) return;
    await platformDeleteTemplate(id);
    refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Form Templates</h2>
        <button className="btn btn-primary" onClick={() => setShowAdd(!showAdd)}>+ Upload Template</button>
      </div>

      {showAdd && (
        <form onSubmit={upload} className="card space-y-3">
          <div className="grid md:grid-cols-2 gap-3">
            <input className="border rounded-lg p-3" placeholder="Template name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
            <select className="border rounded-lg p-3" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
              <option value="college">College</option>
              <option value="government">Government</option>
              <option value="legal">Legal</option>
              <option value="business">Business</option>
              <option value="other">Other</option>
            </select>
          </div>
          <input className="w-full border rounded-lg p-3" placeholder="Description (optional)" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
          <div className="grid md:grid-cols-2 gap-3">
            <select className="border rounded-lg p-3" value={form.language} onChange={e => setForm({ ...form, language: e.target.value })}>
              <option value="en">English</option>
              <option value="hi">Hindi</option>
              <option value="mr">Marathi</option>
            </select>
            <input type="number" min={1} className="border rounded-lg p-3" placeholder="Page count" value={form.pageCount} onChange={e => setForm({ ...form, pageCount: parseInt(e.target.value) || 1 })} />
          </div>
          <div>
            <label className="text-sm font-semibold">Template PDF</label>
            <input type="file" accept="application/pdf" className="w-full border rounded-lg p-3 mt-1" onChange={e => setPdf(e.target.files?.[0] || null)} required />
          </div>
          <div>
            <label className="text-sm font-semibold">Fields JSON</label>
            <div className="text-xs text-slate-500 mb-1">
              Array of {"{ name, label, type, required?, x?, y?, page?, fontSize?, maxWidth? }"}. x/y are pt-from-bottom-left, page is 1-based.
            </div>
            <textarea rows={8} className="w-full border rounded-lg p-3 font-mono text-xs" value={form.fieldsJson} onChange={e => setForm({ ...form, fieldsJson: e.target.value })} />
          </div>
          {msg && <div className="text-red-600 text-sm">{msg}</div>}
          <button className="btn btn-primary" disabled={busy}>{busy ? "Uploading..." : "Upload Template"}</button>
        </form>
      )}

      <div className="card">
        {list.length === 0 ? (
          <div className="text-slate-500 text-sm">No templates yet.</div>
        ) : (
          <div className="space-y-2">
            {list.map(t => (
              <div key={t.id} className="flex items-center justify-between py-2 border-b last:border-0">
                <div>
                  <div className="font-semibold">{t.name} <span className="text-xs text-slate-400 font-normal">· {t.category} · {t.language} · {t.pageCount}pg</span></div>
                  <div className="text-xs text-slate-500">{t.description || "No description"}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={"text-xs px-2 py-1 rounded font-semibold " + (t.isActive ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600")}>
                    {t.isActive ? "ACTIVE" : "INACTIVE"}
                  </span>
                  {t.isActive && (
                    <button className="text-xs text-red-600 font-semibold" onClick={() => remove(t.id)}>Deactivate</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function PlatformDashboard() {
  return (
    <Shell>
      <Routes>
        <Route index element={<Overview />} />
        <Route path="operators" element={<Operators />} />
        <Route path="kyc" element={<KycQueue />} />
        <Route path="templates" element={<Templates />} />
      </Routes>
    </Shell>
  );
}
