import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getPhotoPresets, createPhotoJob, createOrder, verifyPayment } from "../lib/api";
import { openCheckout } from "../lib/razorpay";

export default function PhotoPresetPage() {
  const [params] = useSearchParams();
  const kioskId = params.get("kiosk") || "";

  const [presets, setPresets] = useState<any[]>([]);
  const [preset, setPreset] = useState<string>("passport");
  const [copies, setCopies] = useState(8);
  const [mode, setMode] = useState<"BW" | "COLOR">("COLOR");
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    getPhotoPresets().then(r => setPresets(r.presets));
  }, []);

  useEffect(() => {
    if (!photo) { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(photo);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo || !kioskId) {
      setErr("Please choose a photo and select a kiosk");
      return;
    }
    setBusy(true); setErr("");
    try {
      const job = await createPhotoJob(kioskId, photo, preset, copies, mode);
      const order = await createOrder(job.jobId);
      await openCheckout({
        key: order.razorpayKey,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: order.brand || "ASK Kiosk",
        description: job.presetLabel,
        handler: async (resp: any) => {
          const result = await verifyPayment(job.jobId, resp);
          setCode(result.code);
        },
      });
    } catch (e: any) {
      setErr(e.response?.data?.error || "Failed");
    } finally { setBusy(false); }
  };

  if (code) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
        <div className="card text-center max-w-sm">
          <div className="text-xl font-bold mb-2">Payment Successful</div>
          <div className="text-slate-500 mb-4">Enter this code at the kiosk</div>
          <div className="text-5xl font-bold tracking-widest bg-slate-50 rounded-xl py-6">{code}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b">
        <div className="max-w-2xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="text-sm text-slate-500">← Back</Link>
          <div className="text-lg font-extrabold">ASK <span className="text-brand-500">Kiosk</span></div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-6 py-8">
        <h1 className="text-2xl font-bold">Photo Printing</h1>
        <div className="text-sm text-slate-500 mb-6">Passport, stamp, PAN card sizes — auto-arranged per sheet.</div>

        {!kioskId && (
          <div className="card bg-amber-50 border border-amber-200 mb-4">
            <div className="font-semibold">Pick a kiosk first</div>
            <Link to="/find" className="btn btn-primary mt-3 text-sm">Find a kiosk →</Link>
          </div>
        )}

        <form onSubmit={submit} className="card space-y-4">
          <div>
            <label className="text-sm font-semibold">Upload photo</label>
            <input
              type="file"
              accept="image/*"
              className="w-full border rounded-lg p-3 mt-1"
              onChange={e => setPhoto(e.target.files?.[0] || null)}
              required
            />
            {previewUrl && (
              <div className="mt-3 flex items-center gap-3">
                <img src={previewUrl} className="w-24 h-32 object-cover rounded-lg border" />
                <div className="text-xs text-slate-500">Preview</div>
              </div>
            )}
          </div>

          <div>
            <label className="text-sm font-semibold">Size</label>
            <div className="grid grid-cols-2 gap-2 mt-1">
              {presets.map(p => (
                <button
                  type="button"
                  key={p.key}
                  className={"btn text-left " + (preset === p.key ? "btn-primary" : "btn-ghost")}
                  onClick={() => setPreset(p.key)}
                >
                  <div className="text-xs">
                    <div className="font-bold">{p.label}</div>
                    <div className="opacity-75">{p.copiesPerSheet}/sheet</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-semibold">Copies</label>
            <div className="flex items-center gap-3 mt-1">
              <button type="button" className="btn btn-ghost px-4" onClick={() => setCopies(Math.max(1, copies - 1))}>-</button>
              <div className="w-16 text-center font-bold">{copies}</div>
              <button type="button" className="btn btn-ghost px-4" onClick={() => setCopies(Math.min(50, copies + 1))}>+</button>
            </div>
          </div>

          <div>
            <label className="text-sm font-semibold">Color</label>
            <div className="grid grid-cols-2 gap-2 mt-1">
              <button type="button" className={"btn " + (mode === "BW" ? "btn-primary" : "btn-ghost")} onClick={() => setMode("BW")}>B&W</button>
              <button type="button" className={"btn " + (mode === "COLOR" ? "btn-primary" : "btn-ghost")} onClick={() => setMode("COLOR")}>Color</button>
            </div>
          </div>

          {err && <div className="text-red-600 text-sm">{err}</div>}
          <button className="btn btn-brand w-full" disabled={busy || !kioskId || !photo}>
            {busy ? "Processing..." : "Build Sheet, Pay & Get Code →"}
          </button>
        </form>
      </div>
    </div>
  );
}
