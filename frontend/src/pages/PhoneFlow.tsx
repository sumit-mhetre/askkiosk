import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  getKioskInfo, uploadJob, configureJob, createOrder, verifyPayment, getJobStatus,
} from "../lib/api";
import { openCheckout } from "../lib/razorpay";

type Step = "UPLOAD" | "CONFIG" | "PAYING" | "CODE" | "WAITING_PRINT" | "DONE";

export default function PhoneFlow() {
  const [params] = useSearchParams();
  const kioskId = params.get("kiosk") || "";

  const [kiosk, setKiosk] = useState<any>(null);
  const [step, setStep] = useState<Step>("UPLOAD");
  const [files, setFiles] = useState<File[]>([]);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobFiles, setJobFiles] = useState<any[]>([]);
  const [configs, setConfigs] = useState<Record<string, any>>({});
  const [sharedCfg, setSharedCfg] = useState({ copies: 1, mode: "BW", doubleSided: false });
  const [multiMode, setMultiMode] = useState<"single" | "shared" | "per_file">("single");
  const [price, setPrice] = useState<any>(null);
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Persist code across refresh
  useEffect(() => {
    const saved = localStorage.getItem("ak:active_code");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.kioskId === kioskId && Date.now() - parsed.savedAt < 60 * 60 * 1000) {
          setCode(parsed.code);
          setJobId(parsed.jobId);
          setStep("CODE");
        } else {
          localStorage.removeItem("ak:active_code");
        }
      } catch { /* ignore */ }
    }
  }, [kioskId]);

  useEffect(() => {
    if (!kioskId) return;
    getKioskInfo(kioskId).then(setKiosk).catch(() => setError("Kiosk not found"));
  }, [kioskId]);

  // Poll for print status once we have a code
  useEffect(() => {
    if (!jobId || step !== "CODE") return;
    const t = setInterval(async () => {
      try {
        const s = await getJobStatus(jobId);
        if (s.state === "PRINTING" || s.state === "QUEUED") {
          setStep("WAITING_PRINT");
        } else if (s.state === "PRINTED_OK") {
          setStep("DONE");
          localStorage.removeItem("ak:active_code");
        } else if (s.state === "FAILED_REFUNDED" || s.state === "EXPIRED") {
          setStep("DONE");
          setError(s.state === "EXPIRED" ? "Code expired" : "Printing failed, refund issued");
          localStorage.removeItem("ak:active_code");
        }
      } catch { /* retry */ }
    }, 3000);
    return () => clearInterval(t);
  }, [jobId, step]);

  const onFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (!selected.length) return;
    setFiles(selected);
    setMultiMode(selected.length > 1 ? "shared" : "single");
    setBusy(true);
    setError("");
    try {
      const res = await uploadJob(kioskId, selected);
      setJobId(res.jobId);
      setJobFiles(res.files);
      const initial: Record<string, any> = {};
      for (const f of res.files) {
        initial[f.id] = { pageCount: 1, copies: 1, mode: "BW", doubleSided: false };
      }
      setConfigs(initial);
      setStep("CONFIG");
    } catch (e: any) {
      setError(e.response?.data?.error || "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const onConfigure = async () => {
    if (!jobId) return;
    setBusy(true);
    try {
      const cfg = multiMode === "per_file"
        ? {
            multiMode,
            perFileConfig: jobFiles.map((f) => ({
              fileId: f.id,
              pageCount: configs[f.id]?.pageCount || 1,
              copies: configs[f.id]?.copies || 1,
              mode: configs[f.id]?.mode || "BW",
              doubleSided: configs[f.id]?.doubleSided || false,
            })),
          }
        : {
            multiMode,
            sharedConfig: sharedCfg,
            pageCounts: Object.fromEntries(
              jobFiles.map((f) => [f.id, configs[f.id]?.pageCount || 1])
            ),
          };
      const res = await configureJob(jobId, cfg);
      setPrice(res);
    } catch (e: any) {
      setError(e.response?.data?.error || "Configuration failed");
    } finally {
      setBusy(false);
    }
  };

  const onPay = async () => {
    if (!jobId || !price) return;
    setBusy(true);
    setError("");
    try {
      const order = await createOrder(jobId);
      setStep("PAYING");
      await openCheckout({
        key: order.razorpayKey,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: order.brand || "ASK Kiosk",
        description: `Print at ${kiosk?.kiosk?.name}`,
        theme: { color: kiosk?.operator?.brandPrimaryColor || "#4D90FE" },
        handler: async (resp: any) => {
          try {
            const result = await verifyPayment(jobId, resp);
            setCode(result.code);
            setStep("CODE");
            localStorage.setItem("ak:active_code", JSON.stringify({
              kioskId, jobId, code: result.code, savedAt: Date.now(),
            }));
          } catch (e: any) {
            setError(e.response?.data?.error || "Payment verification failed");
            setStep("CONFIG");
          }
        },
        modal: {
          ondismiss: () => setStep("CONFIG"),
        },
      });
    } catch (e: any) {
      setError(e.response?.data?.error || "Payment setup failed");
      setStep("CONFIG");
    } finally {
      setBusy(false);
    }
  };

  if (!kioskId) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="card text-center max-w-sm">
          <div className="text-2xl font-bold mb-2">Missing kiosk</div>
          <div className="text-slate-500">Scan a kiosk QR to start.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center p-4 pb-20">
      <div className="mt-6 text-center">
        <div className="text-3xl font-extrabold">
          {kiosk?.operator?.brandName || "ASK Kiosk"}
        </div>
        <div className="h-1 w-16 bg-brand-500 mx-auto mt-2 rounded-full" />
        {kiosk?.kiosk?.locationName && (
          <div className="text-sm text-slate-500 mt-2">at {kiosk.kiosk.locationName}</div>
        )}
      </div>

      {kiosk?.paper?.enabled && (
        <div className="mt-4">
          <div className={
            "paper-chip " +
            (kiosk.paper.isEmpty ? "paper-chip-empty"
              : kiosk.paper.isLow ? "paper-chip-low"
              : "paper-chip-ok")
          }>
            {kiosk.paper.isEmpty
              ? "Out of paper"
              : kiosk.paper.isLow
                ? `Low paper: ~${kiosk.paper.available} sheets left`
                : `Paper: ~${kiosk.paper.available} sheets available`}
          </div>
        </div>
      )}

      <div className="w-full max-w-md mt-8">
        {step === "UPLOAD" && (
          <div className="card">
            <div className="text-2xl font-bold text-center mb-2">Print Your Documents</div>
            <div className="text-center text-slate-500 mb-6">Upload PDFs or images to begin</div>
            <label className="btn btn-primary w-full text-center cursor-pointer">
              {busy ? "Uploading..." : "Choose File(s)"}
              <input
                type="file"
                className="hidden"
                multiple={kiosk?.kiosk?.maxFilesPerJob && kiosk.kiosk.maxFilesPerJob > 1}
                accept=".pdf,image/*"
                onChange={onFileSelect}
                disabled={busy}
              />
            </label>
            <div className="text-center text-xs text-slate-400 mt-3">
              PDF or image · up to {kiosk?.kiosk?.maxFileSizeMb || 25}MB
              {kiosk?.kiosk?.maxFilesPerJob > 1 && ` · max ${kiosk.kiosk.maxFilesPerJob} files`}
            </div>
            {error && <div className="text-red-600 text-sm text-center mt-3">{error}</div>}
          </div>
        )}

        {step === "CONFIG" && (
          <div className="card">
            <div className="text-xl font-bold mb-4">Print Options</div>
            <div className="space-y-3 mb-4">
              {jobFiles.map((f) => (
                <div key={f.id} className="flex items-center gap-3 bg-slate-50 rounded-lg p-3">
                  <div className="text-2xl">
                    {f.fileType?.includes("pdf") ? "📄" : "🖼️"}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate">{f.originalName}</div>
                  </div>
                  <input
                    type="number"
                    min="1"
                    className="w-16 border rounded px-2 py-1 text-sm"
                    placeholder="Pages"
                    value={configs[f.id]?.pageCount || ""}
                    onChange={(e) =>
                      setConfigs({ ...configs, [f.id]: { ...configs[f.id], pageCount: parseInt(e.target.value) || 1 } })
                    }
                  />
                </div>
              ))}
            </div>

            {multiMode !== "per_file" && (
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-semibold">Copies</label>
                  <div className="flex items-center gap-3 mt-1">
                    <button className="btn btn-ghost px-4" onClick={() => setSharedCfg({ ...sharedCfg, copies: Math.max(1, sharedCfg.copies - 1) })}>-</button>
                    <div className="w-12 text-center font-bold">{sharedCfg.copies}</div>
                    <button className="btn btn-ghost px-4" onClick={() => setSharedCfg({ ...sharedCfg, copies: Math.min(50, sharedCfg.copies + 1) })}>+</button>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-semibold">Color</label>
                  <div className="grid grid-cols-2 gap-2 mt-1">
                    <button
                      className={"btn " + (sharedCfg.mode === "BW" ? "btn-primary" : "btn-ghost")}
                      onClick={() => setSharedCfg({ ...sharedCfg, mode: "BW" })}
                    >B&W (₹{kiosk?.operator?.pricing?.bwRate}/pg)</button>
                    <button
                      className={"btn " + (sharedCfg.mode === "COLOR" ? "btn-primary" : "btn-ghost")}
                      disabled={!kiosk?.kiosk?.hasColor}
                      onClick={() => setSharedCfg({ ...sharedCfg, mode: "COLOR" })}
                    >Color (₹{kiosk?.operator?.pricing?.colorRate}/pg)</button>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-semibold">Sides</label>
                  <div className="grid grid-cols-2 gap-2 mt-1">
                    <button
                      className={"btn " + (!sharedCfg.doubleSided ? "btn-primary" : "btn-ghost")}
                      onClick={() => setSharedCfg({ ...sharedCfg, doubleSided: false })}
                    >Single-sided</button>
                    <button
                      className={"btn " + (sharedCfg.doubleSided ? "btn-primary" : "btn-ghost")}
                      disabled={!kiosk?.kiosk?.hasDuplex}
                      onClick={() => setSharedCfg({ ...sharedCfg, doubleSided: true })}
                    >Double-sided</button>
                  </div>
                </div>
              </div>
            )}

            <button className="btn btn-primary w-full mt-6" onClick={onConfigure} disabled={busy}>
              {busy ? "Calculating..." : "Review Price"}
            </button>

            {price && (
              <div className="mt-6 bg-slate-50 rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <div className="text-slate-500">Total ({price.sheets} sheet{price.sheets === 1 ? "" : "s"})</div>
                  <div className="text-2xl font-bold">₹{price.total}</div>
                </div>
                {price.paper && !price.paper.ok && (
                  <div className="mt-3 text-sm text-amber-700 bg-amber-50 p-3 rounded">
                    ⚠️ This kiosk has only {price.paper.available} sheets available. Your job needs {price.paper.sheetsNeeded}. You can proceed, or pick another kiosk.
                  </div>
                )}
                <button className="btn btn-brand w-full mt-4" onClick={onPay} disabled={busy}>
                  Pay & Get Code
                </button>
              </div>
            )}

            {error && <div className="text-red-600 text-sm text-center mt-3">{error}</div>}
          </div>
        )}

        {step === "PAYING" && (
          <div className="card text-center">
            <div className="text-xl font-semibold mb-2">Opening payment...</div>
            <div className="text-slate-500">Complete payment in the Razorpay window.</div>
          </div>
        )}

        {step === "CODE" && code && (
          <div className="card text-center">
            <div className="text-2xl font-bold mb-1">Payment Successful</div>
            <div className="text-slate-500 mb-5">Enter this code on the kiosk to print</div>
            <div className="bg-slate-50 rounded-2xl p-6 mb-4">
              <div className="text-4xl font-bold tracking-widest">
                {code.split("").map((d, i) => <span key={i} className="mx-1">{d}</span>)}
              </div>
            </div>
            <div className="text-sm text-slate-500">
              Go to the kiosk, tap Enter Code, type the number above. Collect your printout from the slot.
            </div>
          </div>
        )}

        {step === "WAITING_PRINT" && (
          <div className="card text-center">
            <div className="text-2xl font-bold mb-2">Printing...</div>
            <div className="text-slate-500">Hang on, your documents are being printed.</div>
          </div>
        )}

        {step === "DONE" && (
          <div className="card text-center">
            {error ? (
              <>
                <div className="text-5xl mb-3">⚠️</div>
                <div className="text-xl font-bold mb-2">{error}</div>
              </>
            ) : (
              <>
                <div className="text-5xl mb-3">✅</div>
                <div className="text-xl font-bold mb-2">Printed!</div>
                <div className="text-slate-500">Collect your documents from the kiosk.</div>
              </>
            )}
            <button className="btn btn-primary mt-6" onClick={() => window.location.reload()}>
              Print another
            </button>
          </div>
        )}
      </div>

      <div className="text-center text-sm text-slate-400 mt-8">
        Need help? Ask at the counter.
      </div>
    </div>
  );
}
