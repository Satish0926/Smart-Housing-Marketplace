import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { resolveAssetUrl } from "../utils/assetUrl";
import { formatCompactCurrency, formatCurrency } from "../utils/formatters";
import { getAiInsights } from "../utils/propertyInsights";

// ── colour helpers ────────────────────────────────────────────────────────────
const TONE = {
  emerald: {
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    badge: "bg-emerald-100 text-emerald-800",
    icon: "bg-emerald-100 text-emerald-700",
    bar: "bg-emerald-400",
    text: "text-emerald-700",
  },
  sky: {
    bg: "bg-sky-50",
    border: "border-sky-200",
    badge: "bg-sky-100 text-sky-800",
    icon: "bg-sky-100 text-sky-700",
    bar: "bg-sky-400",
    text: "text-sky-700",
  },
  amber: {
    bg: "bg-amber-50",
    border: "border-amber-200",
    badge: "bg-amber-100 text-amber-800",
    icon: "bg-amber-100 text-amber-700",
    bar: "bg-amber-400",
    text: "text-amber-700",
  },
  rose: {
    bg: "bg-rose-50",
    border: "border-rose-200",
    badge: "bg-rose-100 text-rose-800",
    icon: "bg-rose-100 text-rose-700",
    bar: "bg-rose-400",
    text: "text-rose-700",
  },
  slate: {
    bg: "bg-slate-50",
    border: "border-slate-200",
    badge: "bg-slate-100 text-slate-700",
    icon: "bg-slate-100 text-slate-600",
    bar: "bg-slate-300",
    text: "text-slate-600",
  },
};

function tone(color) {
  return TONE[color] || TONE.slate;
}

// ── sub-components ────────────────────────────────────────────────────────────

function SectionHeader({ icon, title, subtitle }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-2xl">{icon}</span>
      <div>
        <h3 className="text-base font-bold text-textMain">{title}</h3>
        {subtitle && <p className="text-xs text-textDim">{subtitle}</p>}
      </div>
    </div>
  );
}

function ProCard({ item }) {
  return (
    <div className="flex items-start gap-3 rounded-[18px] border border-emerald-100 bg-white px-4 py-3 shadow-[0_4px_12px_rgba(16,185,129,0.06)]">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-emerald-100 text-lg">
        {item.icon}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-emerald-800">{item.title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-textDim">{item.detail}</p>
      </div>
    </div>
  );
}

function ConCard({ item }) {
  return (
    <div className="flex items-start gap-3 rounded-[18px] border border-rose-100 bg-white px-4 py-3 shadow-[0_4px_12px_rgba(239,68,68,0.06)]">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-rose-100 text-lg">
        {item.icon}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-rose-800">{item.title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-textDim">{item.detail}</p>
      </div>
    </div>
  );
}

function PriceEvaluation({ evaluation }) {
  const t = tone(evaluation.statusColor);
  const hasData = evaluation.comparablesCount > 0;

  return (
    <div className={`rounded-[22px] border ${t.border} ${t.bg} p-5`}>
      <SectionHeader icon="💰" title="Price Evaluation" subtitle={hasData ? `Based on ${evaluation.comparablesCount} comparable listings` : "No comparable listings found"} />

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-[16px] border border-white bg-white/80 px-4 py-3 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-textDim">Market Avg</p>
          <p className="mt-1 text-lg font-bold text-textMain">
            {hasData ? formatCurrency(evaluation.marketPrice) : "—"}
          </p>
        </div>
        <div className="rounded-[16px] border border-white bg-white/80 px-4 py-3 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-textDim">Listed Price</p>
          <p className="mt-1 text-lg font-bold text-textMain">{formatCurrency(evaluation.listedPrice)}</p>
        </div>
        <div className="rounded-[16px] border border-white bg-white/80 px-4 py-3 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-textDim">Difference</p>
          <p className={`mt-1 text-lg font-bold ${hasData ? (evaluation.difference > 0 ? "text-rose-600" : "text-emerald-600") : "text-textDim"}`}>
            {hasData
              ? `${evaluation.difference > 0 ? "+" : ""}${formatCurrency(evaluation.difference)}`
              : "—"}
          </p>
        </div>
      </div>

      {/* Status badge + bar */}
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className={`rounded-full px-4 py-1.5 text-sm font-bold ${t.badge}`}>
          {evaluation.status}
        </span>
        {hasData && (
          <span className="text-xs text-textDim">
            {evaluation.diffPct > 0 ? `+${evaluation.diffPct}` : evaluation.diffPct}% vs market
          </span>
        )}
      </div>

      {hasData && (
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all ${t.bar}`}
            style={{ width: `${Math.min(100, Math.max(5, 50 + evaluation.diffPct))}%` }}
          />
        </div>
      )}
    </div>
  );
}

function Recommendation({ recommendation, recColor, recIcon, recExplanation }) {
  const t = tone(recColor);
  return (
    <div className={`rounded-[22px] border-2 ${t.border} ${t.bg} p-5`}>
      <SectionHeader icon="🧠" title="AI Buy Recommendation" subtitle="Combines price, pros, cons, and market position" />
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <div className={`rounded-[18px] border ${t.border} bg-white px-5 py-3 shadow-sm`}>
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-textDim">Verdict</p>
          <p className={`mt-1 text-xl font-bold ${t.text}`}>
            {recIcon} {recommendation}
          </p>
        </div>
        <p className="flex-1 text-sm leading-relaxed text-textDim">{recExplanation}</p>
      </div>
    </div>
  );
}

function SimilarCard({ property, publicBaseUrl }) {
  const navigate = useNavigate();
  const img = property.gallery_image_urls?.[0] || property.image_url || "";
  return (
    <button
      type="button"
      onClick={() => navigate(`/app/property/${property.id}`)}
      className="group overflow-hidden rounded-[20px] border border-slate-200 bg-white text-left shadow-[0_4px_16px_rgba(14,39,80,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(14,39,80,0.10)]"
    >
      <div className="relative h-36 overflow-hidden bg-slate-100">
        {img ? (
          <img
            src={resolveAssetUrl(img, publicBaseUrl)}
            alt={property.title}
            className="h-full w-full object-cover transition group-hover:scale-105"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-slate-100 to-slate-200" />
        )}
        <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-textMain shadow-sm">
          {property.bhk} BHK
        </span>
      </div>
      <div className="p-3">
        <p className="line-clamp-1 text-sm font-semibold text-textMain">{property.title}</p>
        <p className="mt-0.5 text-xs text-textDim">{property.area_name}, {property.city}</p>
        <p className="mt-2 text-sm font-bold text-[#1769ff]">{formatCompactCurrency(property.price)}</p>
      </div>
    </button>
  );
}

// ── main component ────────────────────────────────────────────────────────────

function PropertyInsights({ property, similarProperties = [], publicBaseUrl = "" }) {
  const insights = useMemo(
    () => (property ? getAiInsights(property, similarProperties) : null),
    [property, similarProperties]
  );

  if (!insights) return null;

  const { pros, cons, priceEvaluation, recommendation, recColor, recIcon, recExplanation, similarProperties: similars } = insights;

  return (
    <div className="space-y-5">
      {/* ── Header ── */}
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-[14px] bg-[linear-gradient(135deg,#1769ff_0%,#13a3b3_100%)] text-white shadow-[0_8px_20px_rgba(23,105,255,0.22)]">
          🧠
        </div>
        <div>
          <h2 className="text-lg font-bold text-textMain">AI Property Insights</h2>
          <p className="text-xs text-textDim">Powered by listing signals, market data, and comparable analysis</p>
        </div>
      </div>

      {/* ── Pros + Cons side by side ── */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Pros */}
        <div className="rounded-[22px] border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-5">
          <SectionHeader
            icon="✔"
            title={`Advantages (${pros.length})`}
            subtitle="Reasons this property stands out"
          />
          <div className="mt-4 space-y-2">
            {pros.length > 0 ? (
              pros.map((item) => <ProCard key={item.title} item={item} />)
            ) : (
              <p className="text-sm text-textDim">No notable advantages detected from listing data.</p>
            )}
          </div>
        </div>

        {/* Cons */}
        <div className="rounded-[22px] border border-rose-200 bg-gradient-to-br from-rose-50 via-white to-orange-50 p-5">
          <SectionHeader
            icon="⚠"
            title={`Disadvantages (${cons.length})`}
            subtitle="Risks and concerns to consider"
          />
          <div className="mt-4 space-y-2">
            {cons.length > 0 ? (
              cons.map((item) => <ConCard key={item.title} item={item} />)
            ) : (
              <p className="text-sm text-textDim">No significant concerns detected.</p>
            )}
          </div>
        </div>
      </div>

      {/* ── Price Evaluation ── */}
      <PriceEvaluation evaluation={priceEvaluation} />

      {/* ── Recommendation ── */}
      <Recommendation
        recommendation={recommendation}
        recColor={recColor}
        recIcon={recIcon}
        recExplanation={recExplanation}
      />

      {/* ── Similar Properties ── */}
      {similars.length > 0 && (
        <div>
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-textMain">Similar Properties</h3>
              <p className="text-xs text-textDim">
                {similars.length} comparable {property.bhk}BHK listing{similars.length > 1 ? "s" : ""} in {property.city}
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {similars.map((p) => (
              <SimilarCard key={p.id} property={p} publicBaseUrl={publicBaseUrl} />
            ))}
          </div>
        </div>
      )}

      <p className="text-xs text-textDim">
        AI insights are generated from listing data and comparable market signals. This is a decision-support tool, not financial advice.
      </p>
    </div>
  );
}

export default PropertyInsights;
