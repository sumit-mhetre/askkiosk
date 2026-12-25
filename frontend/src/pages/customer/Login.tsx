import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { customerOtpRequest, customerOtpVerify, setToken } from "../../lib/api";

export default function CustomerLogin() {
  const nav = useNavigate();
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [name, setName] = useState("");
  const [devOtp, setDevOtp] = useState<string | undefined>();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const request = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    try {
      const r = await customerOtpRequest(phone);
      setDevOtp(r.devOtp);
      setStep("otp");
    } catch (e: any) {
      setErr(e.response?.data?.error || "Failed");
    } finally { setBusy(false); }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    try {
      const { token } = await customerOtpVerify(phone, otp, name);
      setToken(token);
      localStorage.setItem("ak:role", "customer");
      nav("/account/library");
    } catch (e: any) {
      setErr(e.response?.data?.error || "Invalid OTP");
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
      <div className="card w-full max-w-sm">
        <Link to="/" className="text-sm text-slate-500 hover:text-slate-900">← Back to site</Link>
        <div className="text-2xl font-extrabold mt-4">ASK <span className="text-brand-500">Kiosk</span></div>
        <div className="text-xl font-bold mt-6">Customer Login</div>
        <div className="text-slate-500 text-sm">Save documents, reprint with one tap, view history.</div>

        {step === "phone" ? (
          <form onSubmit={request} className="mt-6 space-y-3">
            <input
              className="w-full border rounded-lg p-3"
              type="tel"
              placeholder="Phone number (+91...)"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              required
            />
            {err && <div className="text-red-600 text-sm">{err}</div>}
            <button className="btn btn-primary w-full" disabled={busy}>
              {busy ? "Sending..." : "Send OTP"}
            </button>
          </form>
        ) : (
          <form onSubmit={verify} className="mt-6 space-y-3">
            <input
              className="w-full border rounded-lg p-3 text-center text-2xl tracking-widest"
              placeholder="6-digit OTP"
              maxLength={6}
              value={otp}
              onChange={e => setOtp(e.target.value.replace(/\D/g, ""))}
              required
            />
            <input
              className="w-full border rounded-lg p-3"
              placeholder="Your name (optional)"
              value={name}
              onChange={e => setName(e.target.value)}
            />
            {devOtp && (
              <div className="text-xs text-amber-600 bg-amber-50 p-2 rounded">
                Dev OTP: {devOtp}
              </div>
            )}
            {err && <div className="text-red-600 text-sm">{err}</div>}
            <button className="btn btn-primary w-full" disabled={busy}>
              {busy ? "Verifying..." : "Verify & Login"}
            </button>
            <button type="button" className="text-sm text-slate-500 w-full" onClick={() => setStep("phone")}>
              ← Change phone
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
