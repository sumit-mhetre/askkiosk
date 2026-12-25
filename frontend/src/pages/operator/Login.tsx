import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { operatorLogin, setToken } from "../../lib/api";

export default function OperatorLogin() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      const { token } = await operatorLogin(email, password);
      setToken(token);
      localStorage.setItem("ak:role", "operator");
      nav("/operator");
    } catch (e: any) {
      setErr(e.response?.data?.error || "Login failed");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
      <div className="card w-full max-w-md">
        <Link to="/" className="text-sm text-slate-500 hover:text-slate-900">← Back to site</Link>
        <div className="text-2xl font-extrabold mt-4">ASK <span className="text-brand-500">Kiosk</span></div>
        <div className="text-xl font-bold mt-6">Operator Login</div>
        <div className="text-slate-500 text-sm">Access your kiosks, revenue, and settlements.</div>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label className="text-sm font-semibold">Email</label>
            <input className="w-full border rounded-lg p-3 mt-1" type="email" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div>
            <label className="text-sm font-semibold">Password</label>
            <input className="w-full border rounded-lg p-3 mt-1" type="password" value={password} onChange={e => setPassword(e.target.value)} required />
          </div>
          {err && <div className="text-red-600 text-sm">{err}</div>}
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? "Signing in..." : "Sign In"}
          </button>
          <div className="text-center text-sm text-slate-500">
            New operator? <Link to="/operator/signup" className="text-brand-600 font-semibold">Sign up</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
