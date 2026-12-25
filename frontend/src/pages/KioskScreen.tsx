import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { claimAtKiosk, getKioskPaper } from "../lib/api";

type View = "HOME" | "VERIFYING" | "QUEUED" | "VERIFIED" | "FAILED";

export default function KioskScreen() {
  const [params] = useSearchParams();
  const kioskId = params.get("kiosk") || "";
  const phoneUrl = window.location.origin + "/print" + (kioskId ? `?kiosk=${kioskId}` : "");

  const [view, setView] = useState<View>("HOME");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [paper, setPaper] = useState<any>(null);
  const [queuePos, setQueuePos] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");
  const autoFired = useRef(false);

  useEffect(() => {
    document.body.style.background = "#0B1228";
    return () => { document.body.style.background = ""; };
  }, []);

  useEffect(() => {
    if (!kioskId) return;
    const tick = () => getKioskPaper(kioskId).then(setPaper).catch(() => {});
    tick();
    const t = setInterval(tick, 15000);
    return () => clearInterval(t);
  }, [kioskId]);

  useEffect(() => {
    if (code.length === 6 && view === "HOME" && !busy && !autoFired.current) {
      autoFired.current = true;
      submit();
    }
    if (code.length < 6) autoFired.current = false;
  }, [code, view, busy]);

  const press = (d: string) => {
    if (code.length < 6) setCode(code + d);
  };
  const back = () => setCode(code.slice(0, -1));
  const clear = () => setCode("");
  const reset = () => {
    setCode("");
    setView("HOME");
    setErrorMsg("");
    autoFired.current = false;
  };

  const submit = async () => {
    if (code.length !== 6) return;
    setBusy(true);
    setView("VERIFYING");
    try {
      const r = await claimAtKiosk(kioskId, code);
      if (r.ok) {
        if (r.queued) {
          setQueuePos(r.position);
          setView("QUEUED");
          setTimeout(reset, 6000);
        } else {
          setView("VERIFIED");
          setTimeout(reset, 4000);
        }
      } else {
        setErrorMsg(r.message || "Invalid code");
        setView("FAILED");
        setTimeout(reset, 4000);
      }
    } catch (e: any) {
      setErrorMsg(e.response?.data?.message || "Error verifying code");
      setView("FAILED");
      setTimeout(reset, 4000);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="kiosk-dark min-h-screen flex flex-col items-center p-8">
      <div className="text-center mb-6">
        <div className="text-4xl font-extrabold tracking-tight">ASK Kiosk</div>
        <div className="h-1 w-20 bg-brand-500 mx-auto mt-2 rounded-full" />
        <div className="text-sm text-slate-400 mt-2">Print Your Documents</div>
      </div>

      {view === "HOME" && paper?.enabled && (
        <div className={
          "paper-chip mb-4 " +
          (paper.isEmpty ? "paper-chip-empty"
            : paper.isLow ? "paper-chip-low"
            : "paper-chip-ok")
        }>
          <span className="w-2 h-2 rounded-full bg-current"></span>
          <span>
            {paper.isEmpty
              ? "Out of paper"
              : paper.isLow
                ? `Paper running low: ~${paper.available} sheets left`
                : `Paper available: ~${paper.available} sheets`}
          </span>
        </div>
      )}

      {view === "HOME" && (
        <div className="grid md:grid-cols-2 gap-8 max-w-4xl w-full card">
          <div className="text-center">
            <div className="text-lg font-semibold mb-3 text-slate-700">Scan QR Code to Start</div>
            <div className="bg-white p-4 rounded-xl inline-block">
              <QRCodeSVG value={phoneUrl} size={220} />
            </div>
            <div className="text-xs text-slate-500 mt-2">Scan with any camera or QR app</div>
          </div>
          <div className="text-center">
            <div className="text-lg font-semibold mb-3 text-slate-700">Enter Your Code</div>
            <div className="text-xs text-slate-500 mb-3">Type the 6 digit code from your phone</div>
            <div className="flex items-center justify-center gap-2 mb-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className={"w-11 h-14 rounded-lg border-2 flex items-center justify-center text-2xl font-bold " +
                  (code[i] ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-300 bg-white text-slate-300")
                }>
                  {code[i] || ""}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {["1","2","3","4","5","6","7","8","9"].map(d => (
                <button key={d} className="btn btn-ghost h-14 text-xl bg-white" onClick={() => press(d)}>{d}</button>
              ))}
              <button className="btn btn-ghost h-14 text-base bg-white" onClick={clear}>C</button>
              <button className="btn btn-ghost h-14 text-xl bg-white" onClick={() => press("0")}>0</button>
              <button className="btn btn-ghost h-14 text-base bg-white" onClick={back}>⌫</button>
            </div>
            <button
              className="btn btn-primary w-full mt-4"
              disabled={code.length !== 6 || busy}
              onClick={submit}
            >
              Submit
            </button>
          </div>
        </div>
      )}

      {view === "VERIFYING" && (
        <div className="card text-center p-16 max-w-md">
          <div className="text-6xl font-bold tracking-widest animate-digit-pop">
            {code.split("").map((d, i) => <span key={i}>{d}</span>)}
          </div>
          <div className="mt-6 text-slate-500">Verifying...</div>
        </div>
      )}

      {view === "VERIFIED" && (
        <div className="card text-center p-16 max-w-md animate-spring-in">
          <div className="w-24 h-24 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto mb-6 text-5xl">✓</div>
          <div className="text-2xl font-bold">Code Verified</div>
          <div className="text-slate-500 mt-2">Printing your documents...</div>
        </div>
      )}

      {view === "QUEUED" && (
        <div className="card text-center p-16 max-w-md animate-spring-in">
          <div className="text-5xl font-bold text-amber-500 mb-4">#{queuePos}</div>
          <div className="text-xl font-semibold">In queue</div>
          <div className="text-slate-500 mt-2">Another job is printing. Yours is next.</div>
        </div>
      )}

      {view === "FAILED" && (
        <div className="card text-center p-16 max-w-md animate-spring-in">
          <div className="w-24 h-24 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-6 text-5xl">✗</div>
          <div className="text-2xl font-bold">Try Again</div>
          <div className="text-slate-500 mt-2">{errorMsg}</div>
          <button className="btn btn-primary mt-6" onClick={reset}>Done</button>
        </div>
      )}
    </div>
  );
}
