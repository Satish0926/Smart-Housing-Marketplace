import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

const PROCESS_MESSAGES = [
  "Checking your credit score \u{1F9E0}...",
  "Talking to banks \u{1F3E6}...",
  "Calculating your EMI \u{1F4CA}...",
  "Almost approved \u{1F680}..."
];

function EMIProcessing() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [progress, setProgress] = useState(8);

  const applicationId = searchParams.get("applicationId") || location.state?.applicationId || "";
  const nextMessage = useMemo(() => {
    if (progress < 30) return PROCESS_MESSAGES[0];
    if (progress < 55) return PROCESS_MESSAGES[1];
    if (progress < 82) return PROCESS_MESSAGES[2];
    return PROCESS_MESSAGES[3];
  }, [progress]);

  useEffect(() => {
    if (!applicationId) {
      navigate("/app/profile", { replace: true });
      return undefined;
    }

    let current = 8;
    const interval = window.setInterval(() => {
      current += 6;
      setProgress(Math.min(current, 96));
    }, 240);

    const timeout = window.setTimeout(() => {
      window.clearInterval(interval);
      setProgress(100);
      navigate(`/app/emi/success?mode=emi&applicationId=${applicationId}`, { replace: true });
    }, 4200);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [applicationId, navigate]);

  return (
    <section className="grid min-h-[70vh] place-items-center">
      <div className="panel w-full max-w-3xl overflow-hidden p-6 text-center sm:p-8">
        <div className="mx-auto max-w-2xl">
          <p className="eyebrow-text">EMI processing</p>
          <h1 className="page-title mt-3">We are processing your loan application</h1>
          <p className="body-copy mt-3">{nextMessage}</p>

          <div className="mt-8 overflow-hidden rounded-full bg-[#dce8fb]">
            <div
              className="h-4 rounded-full bg-[linear-gradient(90deg,#1769ff_0%,#13a3b3_100%)] transition-[width] duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="mt-4 flex items-center justify-between text-xs font-semibold uppercase tracking-[0.14em] text-textDim">
            <span>Application received</span>
            <span>{progress}%</span>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {PROCESS_MESSAGES.map((message) => {
              const active = message === nextMessage;
              return (
                <div
                  key={message}
                  className={`rounded-[18px] border px-4 py-4 text-left transition ${
                    active
                      ? "border-[#8fc4ff] bg-[linear-gradient(135deg,rgba(23,105,255,0.08)_0%,rgba(19,163,179,0.10)_100%)]"
                      : "border-[#dce8fb] bg-white"
                  }`}
                >
                  <p className={`text-sm font-semibold ${active ? "text-textMain" : "text-textDim"}`}>{message}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export default EMIProcessing;
