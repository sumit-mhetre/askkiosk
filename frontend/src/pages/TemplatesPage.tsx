import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { listTemplates } from "../lib/api";

export default function TemplatesPage() {
  const [params] = useSearchParams();
  const kioskId = params.get("kiosk") || "";
  const [templates, setTemplates] = useState<any[]>([]);
  const [category, setCategory] = useState<string>("");

  useEffect(() => {
    listTemplates(category || undefined).then(r => setTemplates(r.templates));
  }, [category]);

  const categories = ["college", "government", "legal", "business"];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="text-xl font-extrabold">ASK <span className="text-brand-500">Kiosk</span></Link>
          <Link to="/" className="text-sm text-slate-500">← Home</Link>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-10">
        <h1 className="text-4xl font-extrabold mb-2">Form Templates</h1>
        <p className="text-slate-600 mb-6">Pre-filled Indian form templates. Fill once on phone. Print at any kiosk.</p>

        <div className="flex items-center gap-2 mb-6 flex-wrap">
          <button
            className={"btn " + (category === "" ? "btn-primary" : "btn-ghost")}
            onClick={() => setCategory("")}
          >All</button>
          {categories.map(c => (
            <button
              key={c}
              className={"btn " + (category === c ? "btn-primary" : "btn-ghost")}
              onClick={() => setCategory(c)}
            >{c[0].toUpperCase() + c.slice(1)}</button>
          ))}
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.length === 0 ? (
            <div className="col-span-full text-center text-slate-500 py-20">No templates found.</div>
          ) : templates.map(t => (
            <div key={t.id} className="card">
              <div className="text-xs font-semibold text-brand-600 uppercase">{t.category}</div>
              <div className="font-bold text-lg mt-2">{t.name}</div>
              <div className="text-sm text-slate-500 mt-1">{t.description || `${t.pageCount} page template`}</div>
              <div className="text-xs text-slate-400 mt-2">Language: {t.language}</div>
              <Link
                to={`/templates/${t.id}/fill${kioskId ? `?kiosk=${kioskId}` : ""}`}
                className="btn btn-primary mt-4 text-sm w-full"
              >Use this template →</Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
