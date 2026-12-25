import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { operatorMe, operatorKiosks } from "../../lib/api";

interface Step {
  key: string;
  title: string;
  description: string;
  done: boolean;
  action: string;
  actionPath: string;
}

export default function OperatorOnboarding() {
  const nav = useNavigate();
  const [steps, setSteps] = useState<Step[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([operatorMe(), operatorKiosks()])
      .then(([meRes, kioskRes]) => {
        const me = meRes.operator;
        const kiosks = kioskRes.kiosks;
        const s: Step[] = [
          {
            key: "profile",
            title: "Complete your profile",
            description: "Business address, PAN, GST (optional)",
            done: !!(me.addressLine1 && me.panNumber && me.city && me.state),
            action: "Fill profile",
            actionPath: "/operator/settings",
          },
          {
            key: "kyc",
            title: "Submit KYC for approval",
            description: "Razorpay reviews your linked account (1-3 business days)",
            done: me.kycStatus === "APPROVED",
            action: me.kycStatus === "PENDING" && me.razorpayAccountId ? "Under review" : "Submit KYC",
            actionPath: "/operator/settings",
          },
          {
            key: "bank",
            title: "Add bank account for payouts",
            description: "Weekly settlements go here via IMPS/NEFT",
            done: !!me.razorpayxFundAccountId,
            action: "Add bank",
            actionPath: "/operator/bank",
          },
          {
            key: "pricing",
            title: "Review your pricing",
            description: "Set per-page rates (B&W, color, duplex discount)",
            done: true, // pricing row is seeded with defaults
            action: "Review pricing",
            actionPath: "/operator/pricing",
          },
          {
            key: "kiosk",
            title: "Add your first kiosk",
            description: "Give it a name, location, and generate the agent key",
            done: kiosks.length > 0,
            action: kiosks.length > 0 ? "Manage kiosks" : "Add kiosk",
            actionPath: "/operator/kiosks",
          },
        ];
        setSteps(s);
        setLoading(false);
      })
      .catch(() => nav("/operator/login"));
  }, []);

  if (loading) return <div className="p-10 text-center">Loading onboarding...</div>;

  const completed = steps.filter(s => s.done).length;
  const allDone = completed === steps.length;

  return (
    <div className="space-y-6">
      <div className="card bg-gradient-to-br from-brand-500 to-blue-600 text-white">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-sm opacity-80 uppercase font-semibold">Welcome</div>
            <div className="text-3xl font-bold mt-2">
              {allDone ? "You're all set." : `${completed} of ${steps.length} complete`}
            </div>
            <div className="opacity-90 mt-1">
              {allDone
                ? "Your kiosks are ready to accept payments."
                : "Finish the steps below to start earning."}
            </div>
          </div>
          <div className="text-6xl opacity-30">
            {allDone ? "✓" : `${Math.round((completed / steps.length) * 100)}%`}
          </div>
        </div>
        <div className="mt-4 bg-white/20 rounded-full h-2 overflow-hidden">
          <div
            className="bg-white h-full transition-all"
            style={{ width: `${(completed / steps.length) * 100}%` }}
          />
        </div>
      </div>

      <div className="space-y-3">
        {steps.map((s, i) => (
          <div key={s.key} className={"card flex items-start gap-4 " + (s.done ? "opacity-60" : "")}>
            <div className={
              "w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0 " +
              (s.done ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-500")
            }>
              {s.done ? "✓" : i + 1}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-bold">{s.title}</div>
              <div className="text-sm text-slate-500 mt-1">{s.description}</div>
            </div>
            {!s.done && (
              <button className="btn btn-primary" onClick={() => nav(s.actionPath)}>
                {s.action} →
              </button>
            )}
          </div>
        ))}
      </div>

      {allDone && (
        <div className="card bg-green-50 border border-green-200 text-center">
          <div className="text-5xl mb-3">🎉</div>
          <div className="text-xl font-bold">All set up.</div>
          <div className="text-slate-600 mt-2">Your kiosks are live. Share the QR codes and start earning.</div>
          <button className="btn btn-primary mt-4" onClick={() => nav("/operator")}>
            Go to dashboard →
          </button>
        </div>
      )}
    </div>
  );
}
