import { useEffect, useState } from "react";
import { ArrowsRightLeft, Calendar, Heart, Note } from "./icons";
import { isHomeCompared, subscribeComparedHomes, toggleComparedHome } from "../services/compareHomes";
import { getPropertyNote, subscribePropertyNotes } from "../services/propertyNotes";
import { isHomeSaved, subscribeSavedHomes, toggleSavedHome } from "../services/savedHomes";
import { getVisitPlanForProperty, subscribeVisitPlans } from "../services/visitPlanner";
import { resolveAssetUrl } from "../utils/assetUrl";
import { formatCurrency } from "../utils/formatters";

function PropertyCard({
  property,
  userId,
  onBuy,
  buyingId,
  onResell,
  resellingId,
  onViewDetails,
  compact = false,
  disableBuy = false,
  buyDisabledLabel = "Unavailable"
}) {
  const publicBaseUrl = import.meta.env.VITE_API_PUBLIC_BASE_URL;
  const [saved, setSaved] = useState(false);
  const [compared, setCompared] = useState(false);
  const [visitPlanned, setVisitPlanned] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const normalizedStatus = String(property.status || "").toLowerCase();
  const sold = normalizedStatus === "sold";
  const pending = normalizedStatus === "pending_seller_approval";
  const reserved = normalizedStatus === "reserved";
  const buyDisabled = sold || pending || reserved || disableBuy;
  const statusLabel = pending ? "Pending" : reserved ? "Reserved" : sold ? "Sold" : property.status || "Available";
  const imageUrl = property.gallery_image_urls?.[0] || property.image_url;
  const lifestyleTags = Array.isArray(property.lifestyle_tags) ? property.lifestyle_tags : [];
  const visibleTags = lifestyleTags.slice(0, compact ? 2 : 3);
  const hiddenTagsCount = Math.max(0, lifestyleTags.length - visibleTags.length);

  useEffect(() => {
    function syncSavedState() {
      setSaved(isHomeSaved(property.id, userId));
    }
    syncSavedState();
    return subscribeSavedHomes(syncSavedState);
  }, [property.id, userId]);

  useEffect(() => {
    function syncCompareState() {
      setCompared(isHomeCompared(property.id, userId));
    }
    syncCompareState();
    return subscribeComparedHomes(syncCompareState);
  }, [property.id, userId]);

  useEffect(() => {
    function syncPlannerState() {
      setVisitPlanned(Boolean(getVisitPlanForProperty(property.id, userId)));
    }
    syncPlannerState();
    return subscribeVisitPlans(syncPlannerState);
  }, [property.id, userId]);

  useEffect(() => {
    function syncNotesState() {
      setNoteSaved(Boolean(getPropertyNote(property.id, userId)?.note));
    }
    syncNotesState();
    return subscribePropertyNotes(syncNotesState);
  }, [property.id, userId]);

  return (
    <article
      className={`group flex h-full min-w-0 flex-col overflow-hidden border border-[#d4e5ff] bg-gradient-to-b from-white via-[#fcfdff] to-[#eff7ff] transition duration-300 hover:-translate-y-1 hover:scale-[1.01] hover:border-[#6aa7ff] ${
        compact
          ? "rounded-[20px] shadow-[0_10px_24px_rgba(14,40,86,0.08)] hover:shadow-[0_16px_32px_rgba(12,30,63,0.12)]"
          : "rounded-[24px] shadow-[0_14px_34px_rgba(14,40,86,0.10)] hover:shadow-[0_20px_44px_rgba(12,30,63,0.16)]"
      }`}
    >
      {imageUrl ? (
        <div className={`relative w-full shrink-0 overflow-hidden bg-gradient-to-br from-[#dce9ff] via-[#d3f0ff] to-[#d2efe6] ${compact ? "h-36" : "h-44 sm:h-48"}`}>
          <img
            src={resolveAssetUrl(imageUrl, publicBaseUrl)}
            alt={property.title}
            className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-[1.05]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0f315f]/55 via-transparent to-transparent" />
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              const result = toggleSavedHome(property, userId);
              setSaved(result.saved);
            }}
            title={saved ? "Remove from shortlist" : "Save to shortlist"}
            className={`absolute right-3 top-3 rounded-full border transition ${
              compact ? "p-1" : "p-1.5"
            } ${
              saved ? "border-rose-400 bg-rose-500/30 text-rose-50" : "border-slate-200/70 bg-white/45 text-white backdrop-blur-sm"
            }`}
            aria-label={saved ? "Remove from saved homes" : "Save this home"}
          >
            <Heart filled={saved} />
          </button>
          <p
            className={`absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] truncate rounded-full border border-white/40 bg-white/20 font-semibold text-white backdrop-blur-md ${
              compact ? "px-2.5 py-1 text-[11px]" : "px-3 py-1 text-xs"
            }`}
          >
            {formatCurrency(property.price)}
          </p>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#071b37]/70 to-transparent" />
        </div>
      ) : (
        <div className={`w-full shrink-0 bg-gradient-to-br from-[#dce9ff] via-[#d3f0ff] to-[#d2efe6] ${compact ? "h-36" : "h-44 sm:h-48"}`} />
      )}
      <div className={`flex flex-1 flex-col ${compact ? "space-y-2.5 p-3" : "space-y-3 p-4"}`}>
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className={`line-clamp-2 min-h-[2.5rem] font-display font-bold leading-tight text-textMain ${compact ? "text-[15px]" : "text-lg"}`}>{property.title}</h3>
            <p className={`line-clamp-2 min-h-[2.4rem] mt-1 text-textDim ${compact ? "text-[13px]" : "text-sm"}`}>
              {property.area_name}, {property.city}
            </p>
            {property.seller_name ? (
              <p className={`mt-0.5 text-textDim ${compact ? "text-[11px]" : "text-xs"}`}>
                By <span className="font-semibold text-textMain">{property.seller_name}</span>
              </p>
            ) : null}
          </div>
          <span
            className={`shrink-0 rounded-full font-semibold ${
              compact ? "px-2.5 py-1 text-[10px]" : "px-3 py-1 text-xs"
            } ${
              sold ? "bg-rose-100 text-rose-700" : pending ? "bg-amber-100 text-amber-700" : reserved ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
            }`}
          >
            {statusLabel}
          </span>
        </div>
        <p className={`line-clamp-2 min-h-[2.8rem] leading-relaxed text-textDim ${compact ? "text-[13px]" : "text-sm"}`}>{property.description}</p>
        <div className={`grid grid-cols-3 text-textDim ${compact ? "gap-1.5 text-[10px]" : "gap-2 text-xs"}`}>
          <p className={`truncate border border-sky-200 bg-sky-50 text-center font-semibold ${compact ? "rounded-[10px] px-1.5 py-1" : "rounded-[12px] px-2 py-1.5"}`}>{property.bhk} Beds</p>
          <p className={`truncate border border-emerald-200 bg-emerald-50 text-center font-semibold ${compact ? "rounded-[10px] px-1.5 py-1" : "rounded-[12px] px-2 py-1.5"}`}>{property.bathrooms} Baths</p>
          <p className={`truncate border border-amber-200 bg-amber-50 text-center font-semibold ${compact ? "rounded-[10px] px-1.5 py-1" : "rounded-[12px] px-2 py-1.5"}`}>{property.square_feet} sqft</p>
        </div>
        {visibleTags.length > 0 ? (
          <div className="flex min-h-[2rem] flex-wrap content-start gap-2">
            {visibleTags.map((tag) => (
              <span
                key={tag}
                className={`rounded-full border border-[#c7dbff] bg-gradient-to-r from-[#f8fbff] to-[#edf5ff] font-semibold text-[#46608a] ${
                  compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs"
                }`}
              >
                {tag}
              </span>
            ))}
            {hiddenTagsCount > 0 ? (
              <span
                className={`rounded-full border border-slate-200 bg-white font-semibold text-textDim ${
                  compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs"
                }`}
              >
                +{hiddenTagsCount}
              </span>
            ) : null}
          </div>
        ) : null}
        <div className="flex min-h-[2.25rem] flex-wrap items-center gap-2">
          <button
            type="button"
            title={compared ? "Remove from compare tray" : "Add to compare tray"}
            onClick={() => {
              toggleComparedHome(property, userId);
            }}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              compared
                ? "border-[#93bcff] bg-[#eaf3ff] text-[#1453cf]"
                : "border-slate-200 bg-white text-textDim hover:border-[#bfd7ff] hover:text-textMain"
            }`}
          >
            <ArrowsRightLeft />
            {compared ? "In Compare" : "Compare"}
          </button>

          {visitPlanned ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
              <Calendar />
              Visit Planned
            </span>
          ) : null}

          {noteSaved ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
              <Note />
              Note Saved
            </span>
          ) : null}
        </div>
        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          {onViewDetails ? (
            <button type="button" title="Open full property details" onClick={() => onViewDetails(property.id)} className={`btn-secondary min-w-[8rem] flex-1 ${compact ? "px-3 py-1.5 text-[12px]" : "px-3.5 py-2"}`}>
              View Details
            </button>
          ) : null}
          {onBuy ? (
            <button
              type="button"
              title={buyDisabled ? "Purchase unavailable for this listing" : "Open payment workspace"}
              disabled={buyingId === property.id || buyDisabled}
              onClick={() => {
                if (!buyDisabled) {
                  onBuy(property);
                }
              }}
              className={`btn-primary min-w-[8rem] flex-1 ${compact ? "px-3 py-1.5 text-[12px]" : "px-3.5 py-2"}`}
            >
              {buyingId === property.id ? "Opening..." : buyDisabled ? (sold ? "Sold Out" : pending ? "Sale Pending" : reserved ? "Reserved" : buyDisabledLabel) : "Buy Property"}
            </button>
          ) : null}
          {onResell ? (
            <button
              type="button"
              title="Publish this home back into the market"
              disabled={resellingId === property.id}
              onClick={() => onResell(property.id)}
              className={`btn-secondary min-w-[8rem] flex-1 ${compact ? "px-3 py-1.5 text-[12px]" : "px-3.5 py-2"}`}
            >
              {resellingId === property.id ? "Relisting..." : "Relist"}
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export default PropertyCard;
