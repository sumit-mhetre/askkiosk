import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { findKiosks } from "../lib/api";

export default function FindKioskPage() {
  const [city, setCity] = useState("");
  const [kiosks, setKiosks] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setBusy(true);
    findKiosks({ city }).then(r => setKiosks(r.kiosks)).finally(() => setBusy(false));
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="text-xl font-extrabold">ASK <span className="text-brand-500">Kiosk</span></Link>
          <Link to="/" className="text-sm text-slate-500">← Home</Link>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-10">
        <h1 className="text-4xl font-extrabold mb-2">Find a kiosk near you</h1>
        <p className="text-slate-600 mb-8">Upload from your phone. Collect at any ASK Kiosk.</p>

        <div className="card mb-6 flex items-center gap-3">
          <input
            className="flex-1 border rounded-lg p-3"
            placeholder="City (e.g. Kolhapur, Pune, Mumbai)"
            value={city}
            onChange={e => setCity(e.target.value)}
          />
          <button className="btn btn-primary" onClick={load} disabled={busy}>
            {busy ? "Searching..." : "Search"}
          </button>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {kiosks.length === 0 ? (
            <div className="col-span-full text-center text-slate-500 py-20">
              No kiosks found. {city && "Try another city."}
            </div>
          ) : kiosks.map(k => (
            <div key={k.id} className="card">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-bold text-lg">{k.name}</div>
                  <div className="text-sm text-slate-500">{k.locationName}</div>
                </div>
                <span className={"text-xs px-2 py-1 rounded font-semibold " +
                  (k.isOnline ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-500")}>
                  {k.isOnline ? "ONLINE" : "OFFLINE"}
                </span>
              </div>
              <div className="text-sm text-slate-600 mt-2">{k.address}</div>
              <div className="text-xs text-slate-500 mt-1">{k.city} · by {k.operator?.brandName}</div>
              <div className="flex items-center gap-2 mt-3 text-xs">
                {k.hasColor && <span className="bg-slate-100 px-2 py-1 rounded">🎨 Color</span>}
                {k.hasDuplex && <span className="bg-slate-100 px-2 py-1 rounded">📄 Duplex</span>}
                {k.hasPhoto && <span className="bg-slate-100 px-2 py-1 rounded">📸 Photo</span>}
              </div>
              <Link to={`/print?kiosk=${k.id}`} className="btn btn-primary w-full mt-4 text-sm">
                Upload for this kiosk →
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
