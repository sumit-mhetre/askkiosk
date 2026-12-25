import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams, useNavigate } from "react-router-dom";
import { getTemplate, createTemplateJob, createOrder, verifyPayment } from "../lib/api";
import { openCheckout } from "../lib/razorpay";

export default function TemplateFillPage() {
  const nav = useNavigate();
  const { id } = useParams();
  const [params] = useSearchParams();
  const kioskId = params.get("kiosk") || "";

  const [template, setTemplate] = useState<any>(null);
  const [fields, setFields] = useState<any[]>([]);
  const [data, setData] = useState<Record<string, string>>({});
  const [copies, setCopies] = useState(1);
  const [mode, setMode] = useState<"BW" | "COLOR">("BW");
  const [doubleSided, setDoubleSided] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    getTemplate(id).then(r => {
      setTemplate(r.template);
      setFields(JSON.parse(r.template.fieldsJson));
    });
  }, [id]);

  const update = (name: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setData({ ...data, [name]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !kioskId) {
      setErr("Please select a kiosk first");
      return;
    }
    setBusy(true); setErr("");
    try {
      const job = await createTemplateJob(id, kioskId, { data, copies, mode, doubleSided });
      const order = await createOrder(job.jobId);
      await openCheckout({
        key: order.razorpayKey,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: order.brand || "ASK Kiosk",
        description: template?.name,
        handler: async (resp: any) => {
          const result = await verifyPayment(job.jobId, resp);
          setCode(result.code);
        },
      });
    } catch (e: any) {
      setErr(e.response?.data?.error || "Failed");
    } finally { setBusy(false); }
  };

  if (!template) return <div className="p-10 text-center">Loading...</div>;

  if (code) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
        <div className="card text-center max-w-sm">
          <div className="text-xl font-bold mb-2">Payment Successful</div>
          <div className="text-slate-500 mb-4">Enter this code at the kiosk</div>
          <div className="text-5xl font-bold tracking-widest bg-slate-50 rounded-xl py-6">
            {code}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b">
        <div className="max-w-2xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/templates" className="text-sm text-slate-500">← Back to templates</Link>
          <div className="text-lg font-extrabold">ASK <span className="text-brand-500">Kiosk</span></div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-6 py-8">
        <h1 className="text-2xl font-bold">{template.name}</h1>
        <div className="text-sm text-slate-500 mb-6">{template.description || `${template.pageCount} page template · ${template.language}`}</div>

        {!kioskId && (
          <div className="card bg-amber-50 border border-amber-200 mb-4">
            <div className="font-semibold">Pick a kiosk first</div>
            <div className="text-sm text-slate-600 mt-1">You need to select a kiosk to print at.</div>
            <Link to="/find" className="btn btn-primary mt-3 text-sm">Find a kiosk →</Link>
          </div>
        )}

        <form onSubmit={submit} className="card space-y-4">
          {fields.map((f) => (
            <div key={f.name}>
              <label className="text-sm font-semibold">
                {f.label}
                {f.required && <span className="text-red-500 ml-1">*</span>}
              </label>
              {f.type === "textarea" ? (
                <textarea
                  className="w-full border rounded-lg p-3 mt-1"
                  rows={4}
                  required={f.required}
                  value={data[f.name] || ""}
                  onChange={update(f.name)}
                />
              ) : (
                <input
                  type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
                  className="w-full border rounded-lg p-3 mt-1"
                  required={f.required}
                  value={data[f.name] || ""}
                  onChange={update(f.name)}
                />
              )}
            </div>
          ))}

          <div className="pt-4 border-t space-y-3">
            <div>
              <label className="text-sm font-semibold">Copies</label>
              <div className="flex items-center gap-3 mt-1">
                <button type="button" className="btn btn-ghost px-4" onClick={() => setCopies(Math.max(1, copies - 1))}>-</button>
                <div className="w-12 text-center font-bold">{copies}</div>
                <button type="button" className="btn btn-ghost px-4" onClick={() => setCopies(Math.min(20, copies + 1))}>+</button>
              </div>
            </div>
            <div>
              <label className="text-sm font-semibold">Color</label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                <button type="button" className={"btn " + (mode === "BW" ? "btn-primary" : "btn-ghost")} onClick={() => setMode("BW")}>B&W</button>
                <button type="button" className={"btn " + (mode === "COLOR" ? "btn-primary" : "btn-ghost")} onClick={() => setMode("COLOR")}>Color</button>
              </div>
            </div>
          </div>

          {err && <div className="text-red-600 text-sm">{err}</div>}
          <button className="btn btn-brand w-full" disabled={busy || !kioskId}>
            {busy ? "Processing..." : "Fill, Pay & Get Code →"}
          </button>
        </form>
      </div>
    </div>
  );
}
