import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import EmptyState from "../components/EmptyState";
import ErrorText from "../components/ErrorText";
import PropertyInsights from "../components/PropertyInsights";
import { Calendar, CheckCircle, Note, Trash } from "../components/icons";
import { useAuth } from "../context/AuthContext";
import { getComparedHomes, isHomeCompared, subscribeComparedHomes, toggleComparedHome } from "../services/compareHomes";
import { getPropertyNote, removePropertyNote, subscribePropertyNotes, upsertPropertyNote } from "../services/propertyNotes";
import { resolveAssetUrl } from "../utils/assetUrl";
import { formatCompactCurrency, formatCurrency } from "../utils/formatters";
import { getAiPropertyPrediction } from "../utils/propertyInsights";
import { isHomeSaved, subscribeSavedHomes, toggleSavedHome } from "../services/savedHomes";
import { getVisitPlanForProperty, markVisitPlanStatus, removeVisitPlan, subscribeVisitPlans, upsertVisitPlan } from "../services/visitPlanner";
import { getPropertyById, searchProperties, trackPropertyView, sellerApproveSale, sellerRejectSale } from "../services/propertyService";
import { isOwnedPropertyForUser } from "../utils/propertyRouting";
import { setNavbarPropertyName } from "../components/TopNavbar";

function getDefaultVisitSlot() {
  const next = new Date();
  next.setDate(next.getDate() + 1);
  next.setHours(11, 0, 0, 0);
  return next.toISOString().slice(0, 16);
}

function PropertyDetailsPage() {
  const { user } = useAuth();
  const { propertyId } = useParams();
  const navigate = useNavigate();
  const publicBaseUrl = import.meta.env.VITE_API_PUBLIC_BASE_URL;

  const [property, setProperty] = useState(null);
  const [similarProperties, setSimilarProperties] = useState([]);
  const [selectedImage, setSelectedImage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [compared, setCompared] = useState(false);
  const [compareCount, setCompareCount] = useState(0);
  const [visitPlan, setVisitPlan] = useState(null);
  const [visitForm, setVisitForm] = useState({ visitAt: getDefaultVisitSlot(), priority: "weekend", note: "" });
  const [plannerMessage, setPlannerMessage] = useState("");
  const [propertyNote, setPropertyNote] = useState(null);
  const [noteForm, setNoteForm] = useState({ note: "", rating: 3 });
  const [noteMessage, setNoteMessage] = useState("");
  const [sellerConfirming, setSellerConfirming] = useState(false);
  const [sellerRejecting, setSellerRejecting] = useState(false);
  const [sellerConfirmError, setSellerConfirmError] = useState("");

  useEffect(() => {
    async function loadProperty() {
      setLoading(true);
      setError("");
      try {
        const data = await getPropertyById(propertyId);
        setProperty(data);
        setNavbarPropertyName(data.title);
        const initialImage = data.image_url || data.gallery_image_urls?.[0];
        if (initialImage) {
          setSelectedImage(resolveAssetUrl(initialImage, publicBaseUrl));
        }
        await trackPropertyView(propertyId);
        // Fetch similar listings for AI insights + similar properties section
        try {
          const similar = await searchProperties({ city: data.city, bhk: data.bhk, limit: 12 });
          setSimilarProperties(similar?.items || []);
        } catch {
          setSimilarProperties([]);
        }
      } catch (apiError) {
        setError(apiError?.response?.data?.detail || "Failed to load property details.");
      } finally {
        setLoading(false);
      }
    }
    loadProperty();
  }, [propertyId]);

  const galleryImages = useMemo(() => {
    if (!property) return [];
    const safeGallery = Array.isArray(property.gallery_image_urls) ? property.gallery_image_urls : [];
    const rawGallery = safeGallery.length
      ? safeGallery
      : property.image_url
      ? [property.image_url]
      : [];
    return rawGallery.map((path) => resolveAssetUrl(path, publicBaseUrl));
  }, [property, publicBaseUrl]);

  const displayImages = useMemo(() => {
    const unique = [];
    [selectedImage, ...galleryImages].forEach((image) => {
      if (image && !unique.includes(image)) unique.push(image);
    });
    return unique;
  }, [galleryImages, selectedImage]);

  const aiPrediction = useMemo(() => (property ? getAiPropertyPrediction(property) : null), [property]);
  const normalizedStatus = String(property?.status || "").toLowerCase();
  const isOwnedProperty = isOwnedPropertyForUser(property, user?.id);
  const isOwner = String(property?.current_owner_id || "") === String(user?.id || "");
  const isPendingSellerApproval = normalizedStatus === "pending_seller_approval";
  const isSellerWithPendingSale = isPendingSellerApproval && isOwner;
  const isSold = normalizedStatus === "sold";
  const canBuy = normalizedStatus === "available" && !isOwner;

  // Poll every 30s while pending — seller and buyer both see live status updates
  useEffect(() => {
    if (!isPendingSellerApproval) return undefined;
    const interval = setInterval(async () => {
      try {
        const fresh = await getPropertyById(propertyId);
        setProperty(fresh);
      } catch {
        // silent
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [isPendingSellerApproval, propertyId]);

  const buyButtonLabel = isOwner
    ? isPendingSellerApproval ? "Sale Pending Your Approval" : "Your Listing"
    : isPendingSellerApproval
    ? String(property?.pending_buyer_id || "") === String(user?.id || "")
      ? "Awaiting Seller Confirmation"
      : "Sale Pending"
    : isSold
    ? "Sold Out"
    : "Buy Property";

  function handleBuyNow() {
    if (!canBuy) return;
    navigate(`/app/property/${propertyId}/buy`);
  }

  async function handleSellerApprove() {
    setSellerConfirmError("");
    setSellerConfirming(true);
    try {
      await sellerApproveSale(propertyId);
      const refreshed = await getPropertyById(propertyId);
      setProperty(refreshed);
    } catch (apiError) {
      setSellerConfirmError(apiError?.response?.data?.detail || "Could not confirm the sale.");
    } finally {
      setSellerConfirming(false);
    }
  }

  async function handleSellerReject() {
    setSellerConfirmError("");
    setSellerRejecting(true);
    try {
      await sellerRejectSale(propertyId);
      const refreshed = await getPropertyById(propertyId);
      setProperty(refreshed);
    } catch (apiError) {
      setSellerConfirmError(apiError?.response?.data?.detail || "Could not reject the sale.");
    } finally {
      setSellerRejecting(false);
    }
  }

  const isFullyOwned =
    String(property?.status || "").toLowerCase() === "sold" &&
    String(property?.current_owner_id || "") === String(user?.id || "");

  useEffect(() => {
    if (property?.id && isFullyOwned) {
      navigate(`/app/my-property/${property.id}`, { replace: true });
    }
  }, [isFullyOwned, navigate, property?.id]);

  useEffect(() => {
    if (!property?.id) {
      setSaved(false);
      return undefined;
    }

    function syncSavedState() {
      setSaved(isHomeSaved(property.id, user?.id));
    }

    syncSavedState();
    return subscribeSavedHomes(syncSavedState);
  }, [property?.id]);

  useEffect(() => {
    if (!property?.id) {
      setCompared(false);
      setCompareCount(0);
      return undefined;
    }

    function syncCompareState() {
      setCompared(isHomeCompared(property.id, user?.id));
      setCompareCount(getComparedHomes(user?.id).length);
    }

    syncCompareState();
    return subscribeComparedHomes(syncCompareState);
  }, [property?.id]);

  useEffect(() => {
    if (!property?.id) {
      setVisitPlan(null);
      setVisitForm({ visitAt: getDefaultVisitSlot(), priority: "weekend", note: "" });
      return undefined;
    }

    function syncVisitPlan() {
      const nextPlan = getVisitPlanForProperty(property.id, user?.id);
      setVisitPlan(nextPlan);
      setVisitForm(
        nextPlan
          ? {
              visitAt: nextPlan.visitAt?.slice(0, 16) || getDefaultVisitSlot(),
              priority: nextPlan.priority || "weekend",
              note: nextPlan.note || ""
            }
          : { visitAt: getDefaultVisitSlot(), priority: "weekend", note: "" }
      );
    }

    syncVisitPlan();
    return subscribeVisitPlans(syncVisitPlan);
  }, [property?.id]);

  useEffect(() => {
    if (!property?.id) {
      setPropertyNote(null);
      setNoteForm({ note: "", rating: 3 });
      return undefined;
    }

    function syncPropertyNote() {
      const nextNote = getPropertyNote(property.id, user?.id);
      setPropertyNote(nextNote);
      setNoteForm({
        note: nextNote?.note || "",
        rating: Number(nextNote?.rating || 3)
      });
    }

    syncPropertyNote();
    return subscribePropertyNotes(syncPropertyNote);
  }, [property?.id]);

  function handleCompareToggle() {
    if (!property) return;
    setPlannerMessage("");
    setNoteMessage("");
    const result = toggleComparedHome(property, user?.id);
    if (result.limitReached) {
      setError("Compare tray supports up to 3 homes at a time.");
      return;
    }
    setError("");
  }

  function handleVisitPlanSave() {
    if (!property) return;
    if (!visitForm.visitAt) {
      setPlannerMessage("Choose a visit slot before saving the plan.");
      return;
    }

    upsertVisitPlan(property, {
      visitAt: new Date(visitForm.visitAt).toISOString(),
      priority: visitForm.priority,
      note: visitForm.note,
      status: visitPlan?.status || "planned"
    }, user?.id);
    setPlannerMessage("Visit plan saved to your personal planner.");
  }

  function handleVisitMarked() {
    if (!property?.id || !visitPlan) return;
    markVisitPlanStatus(property.id, "visited", user?.id);
    setPlannerMessage("Visit marked as completed.");
  }

  function handleVisitRemoved() {
    if (!property?.id) return;
    removeVisitPlan(property.id, user?.id);
    setPlannerMessage("Visit plan removed.");
  }

  function handleNoteSave() {
    if (!property) return;
    if (!noteForm.note.trim()) {
      setNoteMessage("Add a short decision note before saving.");
      return;
    }

    upsertPropertyNote(property, noteForm, user?.id);
    setNoteMessage("Private decision note saved.");
  }

  function handleNoteRemoved() {
    if (!property?.id) return;
    removePropertyNote(property.id, user?.id);
    setNoteMessage("Decision note removed.");
  }

  if (loading) {
    return (
      <div className="panel grid min-h-[260px] place-items-center p-6 text-center">
        <div>
          <div className="mx-auto flex justify-center gap-3">
            <span className="loader-orb" />
            <span className="loader-orb" style={{ animationDelay: "0.12s" }} />
            <span className="loader-orb" style={{ animationDelay: "0.24s" }} />
          </div>
          <p className="mt-5 text-sm font-medium text-textDim">Loading property details...</p>
        </div>
      </div>
    );
  }

  if (!property) {
    return <EmptyState title="Property not found" description={error || "This listing is no longer available."} />;
  }

  if (isFullyOwned) {
    return (
      <div className="panel grid min-h-[220px] place-items-center p-6 text-center">
        <div>
          <div className="mx-auto flex justify-center gap-3">
            <span className="loader-orb" />
            <span className="loader-orb" style={{ animationDelay: "0.12s" }} />
            <span className="loader-orb" style={{ animationDelay: "0.24s" }} />
          </div>
          <p className="mt-5 text-sm font-medium text-textDim">Opening your ownership dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="hero-surface reveal-up p-4 text-white sm:p-5">
        <div className="relative z-10 grid gap-5 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <p className="link-chip border-white/16 bg-white/10 text-white">Listing details</p>
            <h1 className="hero-title mt-4 text-white">{property.title}</h1>
            <p className="body-copy-light mt-3 max-w-2xl">
              {property.area_name}, {property.city} | {property.bhk} BHK | {property.square_feet} sqft
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                className="btn-primary pulse-soft"
                onClick={handleBuyNow}
                disabled={!canBuy}
                title={canBuy ? "Open payment workspace" : "Purchase unavailable"}
              >
                {buyButtonLabel}
              </button>
              <button type="button" className="btn-secondary border-white/20 bg-white/10 text-white hover:bg-white/18" onClick={() => navigate("/app/search")}>
                Back to Search
              </button>
              <button
                type="button"
                className={`btn-secondary border-white/20 bg-white/10 text-white hover:bg-white/18 ${saved ? "!border-rose-200 !bg-rose-200/20 !text-white" : ""}`}
                onClick={() => {
                  const result = toggleSavedHome(property, user?.id);
                  setSaved(result.saved);
                }}
              >
                {saved ? "Saved Home" : "Save Home"}
              </button>
              <button
                type="button"
                className={`btn-secondary border-white/20 bg-white/10 text-white hover:bg-white/18 ${compared ? "!border-sky-200 !bg-sky-200/20 !text-white" : ""}`}
                onClick={handleCompareToggle}
              >
                {compared ? "In Compare" : "Compare Home"}
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="hero-glass-card p-4">
              <p className="eyebrow-text-light">Price</p>
              <p className="stat-value text-white">{formatCompactCurrency(property.price)}</p>
            </div>
            <div className="hero-glass-card p-4">
              <p className="eyebrow-text-light">Beds</p>
              <p className="stat-value text-white">{property.bhk}</p>
            </div>
            <div className="hero-glass-card p-4">
              <p className="eyebrow-text-light">Baths</p>
              <p className="stat-value text-white">{property.bathrooms}</p>
            </div>
            <div className="hero-glass-card p-4">
              <p className="eyebrow-text-light">Views</p>
              <p className="stat-value text-white">{property.view_count || 0}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="panel reveal-up overflow-hidden p-4 sm:p-5">
        <div className="space-y-4">
          <div className="reveal-up grid grid-cols-1 gap-2 xl:grid-cols-[2fr_1fr_1fr]">
            <button
              type="button"
              className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
              onClick={() => {
                if (displayImages[0]) setSelectedImage(displayImages[0]);
              }}
            >
              {displayImages[0] ? (
                <img src={displayImages[0]} alt={`${property.title} main`} className="h-[340px] w-full object-cover md:h-[440px]" />
              ) : (
                <div className="h-[340px] w-full bg-panelSoft md:h-[440px]" />
              )}
            </button>

            <div className="grid grid-cols-1 gap-2">
              {[displayImages[1], displayImages[2]].map((image, index) => (
                <button
                  key={image || `slot-mid-${index}`}
                  type="button"
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
                  onClick={() => {
                    if (image) setSelectedImage(image);
                  }}
                >
                  {image ? (
                    <img src={image} alt={`${property.title} ${index + 2}`} className="h-[168px] w-full object-cover md:h-[216px]" />
                  ) : (
                    <div className="h-[168px] w-full bg-panelSoft md:h-[216px]" />
                  )}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
              onClick={() => {
                if (displayImages[3]) setSelectedImage(displayImages[3]);
              }}
            >
              {displayImages[3] ? (
                <img src={displayImages[3]} alt={`${property.title} side`} className="h-[340px] w-full object-cover md:h-[440px]" />
              ) : displayImages[0] ? (
                <img src={displayImages[0]} alt={`${property.title} fallback`} className="h-[340px] w-full object-cover md:h-[440px]" />
              ) : (
                <div className="h-[340px] w-full bg-panelSoft md:h-[440px]" />
              )}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/70 px-4 py-2 text-sm font-medium text-white">
                <span>Show All Photos</span>
                <span>{displayImages.length || 1}</span>
              </div>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 border-t border-slate-200 pt-4 lg:grid-cols-[0.85fr_1.15fr]">
            <div className="space-y-4">
              <p className="font-display text-[clamp(1.9rem,3.2vw,2.55rem)] font-semibold leading-[0.98] tracking-[-0.05em] text-textMain">
                {formatCurrency(property.price)}
              </p>
              <p className="text-sm font-medium text-textDim">Pricing context, layout facts, and visit planning in one workspace.</p>
              <p className="text-xs font-semibold text-textDim">Status: {property.status || "Available"}</p>
              {property.seller_name ? (
                <div className="mt-1 flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#eef5ff] text-xs font-bold text-[#1769ff]">
                    {property.seller_name.charAt(0).toUpperCase()}
                  </span>
                  <span className="text-xs text-textDim">Listed by <span className="font-semibold text-textMain">{property.seller_name}</span></span>
                </div>
              ) : null}
              {isOwner && !isPendingSellerApproval ? <p className="text-xs font-semibold text-amber-700">You own this listing, so buying is disabled.</p> : null}
              {isSellerWithPendingSale ? <p className="text-xs font-semibold text-amber-700">A buyer is waiting for your confirmation. See the banner below.</p> : null}
              {isPendingSellerApproval && !isOwner && String(property?.pending_buyer_id || "") === String(user?.id || "") ? <p className="text-xs font-semibold text-sky-700">Your payment is submitted. Waiting for the seller to confirm.</p> : null}
              {isPendingSellerApproval && !isOwner && String(property?.pending_buyer_id || "") !== String(user?.id || "") ? <p className="text-xs font-semibold text-amber-700">This property has a pending sale and cannot be purchased right now.</p> : null}
              {isSold ? <p className="text-xs font-semibold text-rose-700">This home has already been sold.</p> : null}
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                  <p className="metric-value">{property.square_feet}</p>
                  <p className="text-xs text-textDim">sqft</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                  <p className="metric-value">{property.bhk}</p>
                  <p className="text-xs text-textDim">beds</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                  <p className="metric-value">{property.bathrooms}</p>
                  <p className="text-xs text-textDim">baths</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                  <p className="metric-value">{property.view_count}</p>
                  <p className="text-xs text-textDim">views</p>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-textDim">{property.description}</p>

              {Array.isArray(property.lifestyle_tags) && property.lifestyle_tags.length ? (
                <div className="flex flex-wrap gap-2">
                  {property.lifestyle_tags.map((tag) => (
                    <span key={tag} className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-textDim">
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div
              className={`rounded-[24px] border p-4 shadow-[0_16px_34px_rgba(14,39,80,0.08)] sm:p-5 ${
                aiPrediction?.tone === "emerald"
                  ? "border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50"
                  : aiPrediction?.tone === "sky"
                  ? "border-sky-200 bg-gradient-to-br from-sky-50 via-white to-blue-50"
                  : aiPrediction?.tone === "rose"
                  ? "border-rose-200 bg-gradient-to-br from-rose-50 via-white to-orange-50"
                  : "border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="eyebrow-text">AI buy signal</p>
                  <h2 className="card-title mt-2">{aiPrediction?.label}</h2>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-textDim">{aiPrediction?.summary}</p>
                </div>
                <div className="rounded-[22px] border border-white/80 bg-white/90 px-4 py-3 text-right shadow-[0_10px_24px_rgba(14,39,80,0.06)]">
                  <p className="eyebrow-text">Signal score</p>
                  <p className="font-display text-[clamp(1.9rem,3.2vw,2.5rem)] font-semibold leading-none tracking-[-0.05em] text-textMain">{aiPrediction?.score}</p>
                  <p className="mt-1 text-xs font-semibold text-textDim">Confidence {aiPrediction?.confidence}%</p>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-[18px] border border-white/80 bg-white/88 px-3 py-3">
                  <p className="eyebrow-text">Price per sqft</p>
                  <p className="mt-2 text-lg font-bold text-textMain">{formatCurrency(aiPrediction?.pricePerSqft || 0)}</p>
                </div>
                <div className="rounded-[18px] border border-white/80 bg-white/88 px-3 py-3">
                  <p className="eyebrow-text">Space per room</p>
                  <p className="mt-2 text-lg font-bold text-textMain">{aiPrediction?.spacePerBedroom || 0} sqft</p>
                </div>
                <div className="rounded-[18px] border border-white/80 bg-white/88 px-3 py-3">
                  <p className="eyebrow-text">Buyer interest</p>
                  <p className="mt-2 text-lg font-bold text-textMain">{property.view_count || 0} views</p>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                {aiPrediction?.reasons.map((reason) => (
                  <div key={reason} className="rounded-[16px] border border-white/80 bg-white/88 px-3 py-2 text-sm text-textDim">
                    {reason}
                  </div>
                ))}
              </div>

              <p className="mt-4 text-xs text-textDim">Prediction uses listing signals like price efficiency, demand, layout, and amenity depth. It is a guidance layer, not financial advice.</p>
            </div>
          </div>

          {/* ── Seller confirmation banner ── */}
          {isSellerWithPendingSale && (
            <div className="rounded-[24px] border-2 border-amber-300 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-5 shadow-[0_16px_34px_rgba(180,100,0,0.10)]">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-amber-700">Action required — Sale pending your approval</p>
                  <h2 className="mt-2 text-xl font-semibold text-textMain">A buyer has submitted payment for this property</h2>
                  <p className="mt-2 text-sm leading-relaxed text-textDim">
                    Payment method: <span className="font-semibold capitalize text-textMain">{property.payment_method || "card"}</span>.
                    {property.payment_method === "cash"
                      ? " The buyer will visit with the full cash amount. Once you physically receive the payment, confirm below to transfer ownership."
                      : " The card payment has been processed. Confirm below to complete the ownership transfer and generate the legal agreement."}
                  </p>
                </div>
                <div className="rounded-[18px] border border-amber-200 bg-white px-4 py-3 text-center shadow-sm">
                  <p className="text-xs text-textDim">Visit slot</p>
                  <p className="mt-1 text-sm font-semibold text-textMain">
                    {property.visit_slot
                      ? new Date(property.visit_slot).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
                      : "Not applicable"}
                  </p>
                </div>
              </div>

              {sellerConfirmError ? <p className="mt-3 text-sm font-semibold text-rose-600">{sellerConfirmError}</p> : null}

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  className="rounded-full bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
                  onClick={handleSellerApprove}
                  disabled={sellerConfirming || sellerRejecting}
                >
                  {sellerConfirming ? "Confirming..." : "✓ Yes, I confirm — complete the sale"}
                </button>
                <button
                  type="button"
                  className="rounded-full border border-rose-300 bg-rose-50 px-6 py-2.5 text-sm font-semibold text-rose-700 shadow-sm transition hover:bg-rose-100 disabled:opacity-60"
                  onClick={handleSellerReject}
                  disabled={sellerConfirming || sellerRejecting}
                >
                  {sellerRejecting ? "Rejecting..." : "✗ Reject — refund the buyer"}
                </button>
                <button type="button" className="btn-secondary px-5 py-2.5" onClick={() => navigate("/app/profile")}>
                  Decide later
                </button>
              </div>
              <p className="mt-3 text-xs text-textDim">
                ⚠ If you do not respond within 24 hours, the sale will be automatically cancelled and the buyer will be refunded.
              </p>
            </div>
          )}

          {/* ── AI Property Insights (full advisor section) ── */}
          <div className="rounded-[26px] border border-[#dce8fb] bg-gradient-to-br from-white via-[#f8fbff] to-[#eef6ff] p-4 shadow-[0_16px_34px_rgba(14,39,80,0.08)] sm:p-5">
            <PropertyInsights
              property={property}
              similarProperties={similarProperties}
              publicBaseUrl={publicBaseUrl}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className="rounded-[24px] border border-[#dce8fb] bg-gradient-to-br from-white via-[#f7fbff] to-[#edf7ff] p-4 shadow-[0_16px_34px_rgba(14,39,80,0.08)] sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="eyebrow-text">Visit planner</p>
                  <h2 className="card-title mt-2">Schedule your property visit</h2>
                  <p className="body-copy mt-2">
                    Create a visit plan with timing, priority, and a short note so the property stays decision-ready.
                  </p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${visitPlan?.status === "visited" ? "bg-emerald-100 text-emerald-700" : "bg-sky-100 text-sky-700"}`}>
                  {visitPlan ? (visitPlan.status === "visited" ? "Visited" : "Planned") : "Not planned"}
                </span>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Visit slot</label>
                  <input
                    type="datetime-local"
                    className="input"
                    value={visitForm.visitAt}
                    min={new Date().toISOString().slice(0, 16)}
                    onChange={(event) => setVisitForm((prev) => ({ ...prev, visitAt: event.target.value }))}
                  />
                </div>
                <div>
                  <label className="label">Priority</label>
                  <select className="input" value={visitForm.priority} onChange={(event) => setVisitForm((prev) => ({ ...prev, priority: event.target.value }))}>
                    <option value="soon">Soon</option>
                    <option value="weekend">Weekend</option>
                    <option value="longshot">Long shot</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="label">Visit note</label>
                  <textarea
                    className="input min-h-[110px]"
                    value={visitForm.note}
                    onChange={(event) => setVisitForm((prev) => ({ ...prev, note: event.target.value.slice(0, 240) }))}
                    placeholder="What do you want to inspect when you visit this property?"
                  />
                </div>
              </div>

              {plannerMessage ? <p className="status-note success mt-4">{plannerMessage}</p> : null}

              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="btn-primary px-4 py-2.5" onClick={handleVisitPlanSave}>
                  <span className="mr-2 inline-flex align-middle"><Calendar /></span>
                  Save visit plan
                </button>
                {visitPlan ? (
                  <>
                    <button type="button" className="btn-secondary px-4 py-2.5" onClick={handleVisitMarked}>
                      <span className="mr-2 inline-flex align-middle"><CheckCircle /></span>
                      Mark visited
                    </button>
                    <button type="button" className="btn-ghost border border-slate-200 bg-white px-4 py-2.5" onClick={handleVisitRemoved}>
                      <span className="mr-2 inline-flex align-middle"><Trash /></span>
                      Remove
                    </button>
                  </>
                ) : null}
              </div>
            </div>

            <div className="rounded-[24px] border border-[#dce8fb] bg-gradient-to-br from-white via-[#fffaf4] to-[#fff4e8] p-4 shadow-[0_16px_34px_rgba(14,39,80,0.08)] sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="eyebrow-text">Decision notes</p>
                  <h2 className="card-title mt-2">Save your private decision notes</h2>
                  <p className="body-copy mt-2">
                    Keep a personal note and quick conviction rating so you remember why this home stands out.
                  </p>
                </div>
                <div className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                  {noteForm.rating}/5 confidence
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${noteForm.rating === value ? "border-amber-300 bg-amber-100 text-amber-800" : "border-slate-200 bg-white text-textDim hover:border-amber-200"}`}
                    onClick={() => setNoteForm((prev) => ({ ...prev, rating: value }))}
                  >
                    {value} Star{value > 1 ? "s" : ""}
                  </button>
                ))}
              </div>

              <div className="mt-4">
                <label className="label">Private note</label>
                <textarea
                  className="input min-h-[140px]"
                  value={noteForm.note}
                  onChange={(event) => setNoteForm((prev) => ({ ...prev, note: event.target.value.slice(0, 400) }))}
                  placeholder="Example: strong light, good layout, still need to check traffic noise and society maintenance."
                />
              </div>

              {noteMessage ? <p className="status-note success mt-4">{noteMessage}</p> : null}

              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="btn-primary px-4 py-2.5" onClick={handleNoteSave}>
                  <span className="mr-2 inline-flex align-middle"><Note /></span>
                  Save note
                </button>
                {propertyNote ? (
                  <button type="button" className="btn-ghost border border-slate-200 bg-white px-4 py-2.5" onClick={handleNoteRemoved}>
                    <span className="mr-2 inline-flex align-middle"><Trash /></span>
                    Remove note
                  </button>
                ) : null}
              </div>
            </div>

            <div className="rounded-2xl border border-[#d2e5ff] bg-gradient-to-r from-[#f8fbff] to-[#edf6ff] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-textMain">Compare tray status</p>
                  <p className="mt-2 text-sm text-textDim">Use the compare tray to keep multiple homes side by side while you browse the marketplace.</p>
                </div>
                <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700">
                  {compareCount}/3 homes
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#d2e5ff] bg-gradient-to-r from-[#f8fbff] to-[#edf6ff] p-4">
            <p className="text-sm font-semibold text-textMain">Neighborhood map</p>
            <p className="mt-2 text-sm text-textDim">Explore surrounding landmarks and commute options in {property.city}.</p>
            <iframe
              title="Location map"
              className="mt-3 h-48 w-full rounded-xl border border-slate-300"
              src={`https://maps.google.com/maps?q=${encodeURIComponent(
                `${property.area_name}, ${property.city}, India`
              )}&t=&z=14&ie=UTF8&iwloc=&output=embed`}
            />
          </div>
          <ErrorText message={error} />
        </div>
      </div>

      <a
        href="tel:+911234567890"
        className="floating-cta bottom-24 sm:bottom-6"
      >
        Contact Now
      </a>
    </section>
  );
}

export default PropertyDetailsPage;
