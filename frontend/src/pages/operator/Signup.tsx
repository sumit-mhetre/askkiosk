import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { operatorSignup, setToken } from "../../lib/api";

export default function OperatorSignup() {
  const nav = useNavigate();
  const [form, setForm] = useState({
    businessName: "", contactName: "", email: "", phone: "", password: "",
    city: "", state: "",
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const { token } = await operatorSignup(form);
      setToken(token);
      localStorage.setItem("ak:role", "operator");
      nav("/operator/start");
    } catch (e: any) {
      setErr(e.response?.data?.error || "Signup failed");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
      <div className="card w-full max-w-lg">
        <Link to="/" className="text-sm text-slate-500 hover:text-slate-900">← Back to site</Link>
        <div className="text-2xl font-extrabold mt-4">ASK <span className="text-brand-500">Kiosk</span></div>
        <div className="text-xl font-bold mt-6">Become an operator</div>
        <div className="text-slate-500 text-sm">Zero setup cost. Start earning from your location.</div>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input className="w-full border rounded-lg p-3" placeholder="Business name" value={form.businessName} onChange={update("businessName")} required />
          <input className="w-full border rounded-lg p-3" placeholder="Your name" value={form.contactName} onChange={update("contactName")} required />
          <input className="w-full border rounded-lg p-3" type="email" placeholder="Email" value={form.email} onChange={update("email")} required />
          <input className="w-full border rounded-lg p-3" placeholder="Phone (+91...)" value={form.phone} onChange={update("phone")} required />
          <input className="w-full border rounded-lg p-3" type="password" placeholder="Password (min 8)" value={form.password} onChange={update("password")} required minLength={8} />
          <div className="grid grid-cols-2 gap-3">
            <input className="w-full border rounded-lg p-3" placeholder="City" value={form.city} onChange={update("city")} />
            <input className="w-full border rounded-lg p-3" placeholder="State" value={form.state} onChange={update("state")} />
          </div>
          {err && <div className="text-red-600 text-sm">{err}</div>}
          <div className="text-xs text-slate-500">
            By signing up you agree to our terms. KYC required before accepting payments.
          </div>
          <button className="btn btn-brand w-full" disabled={busy}>
            {busy ? "Creating account..." : "Create Operator Account →"}
          </button>
          <div className="text-center text-sm text-slate-500">
            Already an operator? <Link to="/operator/login" className="text-brand-600 font-semibold">Sign in</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
