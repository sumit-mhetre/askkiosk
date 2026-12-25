import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { customerMe, customerDocs, customerAddDoc, customerOrders, setToken, invoiceUrl } from "../../lib/api";

export default function CustomerLibrary() {
  const nav = useNavigate();
  const [me, setMe] = useState<any>(null);
  const [docs, setDocs] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [tab, setTab] = useState<"docs" | "orders">("docs");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    customerMe().then(r => setMe(r.customer)).catch(() => nav("/account/login"));
    customerDocs().then(r => setDocs(r.documents));
    customerOrders().then(r => setOrders(r.orders));
  }, []);

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const name = prompt("Name this document (e.g. 'Aadhar front')", file.name) || file.name;
    const category = prompt("Category (id_proof / marksheet / certificate / other)", "other") || "other";
    setUploading(true);
    try {
      await customerAddDoc(file, name, category);
      const r = await customerDocs();
      setDocs(r.documents);
    } finally { setUploading(false); }
  };

  const logout = () => {
    setToken(null);
    nav("/");
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="text-xl font-extrabold">ASK <span className="text-brand-500">Kiosk</span></Link>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-600">{me?.name || me?.phone}</span>
            <button className="text-sm text-slate-500" onClick={logout}>Log out</button>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-6">
        <div className="flex items-center gap-4 mb-6">
          <button className={"btn " + (tab === "docs" ? "btn-primary" : "btn-ghost")} onClick={() => setTab("docs")}>Saved Documents</button>
          <button className={"btn " + (tab === "orders" ? "btn-primary" : "btn-ghost")} onClick={() => setTab("orders")}>Order History</button>
        </div>

        {tab === "docs" && (
          <>
            <div className="card mb-4 text-center">
              <label className="btn btn-brand cursor-pointer">
                {uploading ? "Uploading..." : "+ Upload a document"}
                <input type="file" className="hidden" onChange={upload} disabled={uploading} />
              </label>
              <div className="text-xs text-slate-500 mt-2">Upload once, reprint forever. Documents are encrypted.</div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              {docs.length === 0 ? (
                <div className="text-slate-500 text-sm col-span-2 text-center py-10">No saved documents yet.</div>
              ) : docs.map(d => (
                <div key={d.id} className="card">
                  <div className="flex items-start gap-3">
                    <div className="text-4xl">{d.fileType?.includes("pdf") ? "📄" : "🖼️"}</div>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold truncate">{d.name}</div>
                      <div className="text-xs text-slate-500">{d.category} · {(d.sizeBytes / 1024).toFixed(0)}KB</div>
                      <Link to="/find" className="btn btn-primary mt-3 text-sm">Reprint at a kiosk →</Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "orders" && (
          <div className="space-y-2">
            {orders.length === 0 ? (
              <div className="card text-slate-500 text-sm text-center py-10">No orders yet.</div>
            ) : orders.map(o => (
              <div key={o.id} className="card flex items-center justify-between">
                <div>
                  <div className="font-semibold">{o.originalName || `${o.kind} job`}</div>
                  <div className="text-xs text-slate-500">
                    {o.operator?.brandName} · {o.kiosk?.name} · {new Date(o.createdAt).toLocaleString()}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold">₹{o.amount}</div>
                  <div className="text-xs mt-1">
                    <span className={"px-2 py-1 rounded font-semibold " +
                      (o.state === "PRINTED_OK" ? "bg-green-100 text-green-800" :
                       o.state === "FAILED_REFUNDED" ? "bg-red-100 text-red-800" :
                       "bg-slate-100 text-slate-600")
                    }>{o.state}</span>
                  </div>
                  {o.state === "PRINTED_OK" && (
                    <a
                      href={invoiceUrl(o.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-brand-600 font-semibold mt-2 inline-block"
                    >📄 Invoice</a>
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
