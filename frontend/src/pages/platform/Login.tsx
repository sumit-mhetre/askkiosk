import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { platformLogin, setToken } from "../../lib/api";

export default function PlatformLogin() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { token } = await platformLogin(email, password);
      setToken(token);
      localStorage.setItem("ak:role", "platform");
      nav("/platform");
    } catch (e: any) {
      setErr(e.response?.data?.error || "Login failed");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-900">
      <div className="card w-full max-w-sm">
        <div className="text-xs text-slate-500 uppercase">Platform Admin</div>
        <div className="text-2xl font-extrabold mt-2">ASK <span className="text-brand-500">Kiosk</span></div>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input className="w-full border rounded-lg p-3" type="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
          <input className="w-full border rounded-lg p-3" type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
          {err && <div className="text-red-600 text-sm">{err}</div>}
          <button className="btn btn-primary w-full">Sign In</button>
          <Link to="/" className="text-sm text-slate-500 block text-center">← Back to site</Link>
        </form>
      </div>
    </div>
  );
}
