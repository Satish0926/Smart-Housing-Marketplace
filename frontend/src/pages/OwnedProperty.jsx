import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AgreementViewer from "../components/AgreementViewer";
import EmptyState from "../components/EmptyState";
import ErrorText from "../components/ErrorText";
import { Calendar, CheckCircle, DocumentText, Home } from "../components/icons";
import { useAuth } from "../context/AuthContext";
import { getPropertyById } from "../services/propertyService";
import { resolveAssetUrl } from "../utils/assetUrl";
import { formatCompactCurrency, formatCurrency } from "../utils/formatters";
import { isOwnedPropertyForUser } from "../utils/propertyRouting";
import { setNavbarPropertyName } from "../components/TopNavbar";

function formatOwnershipDate(value) {
  if (!value) {
    return "Ownership date unavailable";
  }

  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function OwnedProperty() {
  const { user } = useAuth();
  const { propertyId } = useParams();
  const navigate = useNavigate();
  const publicBaseUrl = import.meta.env.VITE_API_PUBLIC_BASE_URL || "";

  const [property, setProperty] = useState(null);
  const [selectedImage, setSelectedImage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refunded, setRefunded] = useState(false);

  useEffect(() => {
    async function loadProperty() {
      setLoading(true);
      setError("");
      try {
        const data = await getPropertyById(propertyId);
        setProperty(data);
        setNavbarPropertyName(data.title);
        const previewImage = data.image_url || data.gallery_image_urls?.[0] || "";
        setSelectedImage(resolveAssetUrl(previewImage, publicBaseUrl));
      } catch (apiError) {
        setError(apiError?.response?.data?.detail || "Unable to load the ownership workspace.");
      } finally {
        setLoading(false);
      }
    }

    loadProperty();
  }, [propertyId, publicBaseUrl]);

  const isOwned = isOwnedPropertyForUser(property, user?.id);
  const isPendingBuyer =
    String(property?.status || "").toLowerCase() === "pending_seller_approval" &&
    String(property?.pending_buyer_id || "") === String(user?.id || "");

  // Poll every 30s while pending — detect seller approval OR auto-refund
  useEffect(() => {
    if (!isPendingBuyer) return undefined;
    const interval = setInterval(async () => {
      try {
        const fresh = await getPropertyById(propertyId);
        const freshStatus = String(fresh?.status || "").toLowerCase();
        if (freshStatus === "sold" && String(fresh?.current_owner_id || "") === String(user?.id || "")) {
          // Seller approved — reload to show ownership dashboard
          setProperty(fresh);
        } else if (freshStatus === "available") {
          // Auto-expired or seller rejected — show refund message
          setRefunded(true);
        }
      } catch {
        // silent — keep polling
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [isPendingBuyer, propertyId, user?.id]);

  useEffect(() => {
    if (!loading && property && !isOwned && !isPendingBuyer) {
      navigate(`/app/property/${propertyId}`, { replace: true });
    }
  }, [isOwned, isPendingBuyer, loading, navigate, property, propertyId]);

  const galleryImages = useMemo(() => {
    if (!property) {
      return [];
    }

    const rawImages = Array.isArray(property.gallery_image_urls) && property.gallery_image_urls.length
      ? property.gallery_image_urls
      : property.image_url
      ? [property.image_url]
      : [];

    return rawImages.map((path) => resolveAssetUrl(path, publicBaseUrl));
  }, [property, publicBaseUrl]);

  const displayImages = useMemo(() => {
    const unique = [];
    [selectedImage, ...galleryImages].forEach((image) => {
      if (image && !unique.includes(image)) {
        unique.push(image);
      }
    });
    return unique;
  }, [galleryImages, selectedImage]);

  if (loading) {
    return (
      <div className="panel grid min-h-[280px] place-items-center p-6 text-center">
        <div>
          <div className="mx-auto flex justify-center gap-3">
            <span className="loader-orb" />
            <span className="loader-orb" style={{ animationDelay: "0.12s" }} />
            <span className="loader-orb" style={{ animationDelay: "0.24s" }} />
          </div>
          <p className="mt-5 text-sm font-medium text-textDim">Loading your ownership workspace...</p>
        </div>
      </div>
    );
  }

  if (!property) {
    return <EmptyState title="Owned property not found" description={error || "We could not load this property."} />;
  }

  if (!isOwned && !isPendingBuyer) {
    return null;
  }

  // Buyer is waiting for seller to confirm — show a holding screen
  if (refunded) {
    return (
      <section className="space-y-4">
        <div className="panel reveal-up p-6 text-center sm:p-10">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-rose-100 text-4xl">
            💸
          </div>
          <h1 className="mt-6 text-2xl font-semibold text-textMain">Payment Refunded</h1>
          <p className="mt-3 mx-auto max-w-md text-sm leading-relaxed text-textDim">
            The seller did not respond within 24 hours. Your payment for{" "}
            <span className="font-semibold text-textMain">{property?.title}</span> has been automatically refunded.
            The property is now available again.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" className="btn-primary px-5 py-2.5" onClick={() => navigate("/app/search")}>
              Browse Homes
            </button>
            <button type="button" className="btn-secondary px-5 py-2.5" onClick={() => navigate("/app")}>
              Go to Dashboard
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (isPendingBuyer) {
    const pendingSince = property.pending_since ? new Date(property.pending_since) : null;
    const expiresAt = pendingSince ? new Date(pendingSince.getTime() + 24 * 60 * 60 * 1000) : null;
    const hoursLeft = expiresAt ? Math.max(0, Math.ceil((expiresAt - Date.now()) / (1000 * 60 * 60))) : null;

    return (
      <section className="space-y-4">
        <div className="panel reveal-up p-6 text-center sm:p-10">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-100 text-4xl">
            ⏳
          </div>
          <h1 className="mt-6 text-2xl font-semibold text-textMain">Waiting for Seller Confirmation</h1>
          <p className="mt-3 mx-auto max-w-md text-sm leading-relaxed text-textDim">
            Your payment for <span className="font-semibold text-textMain">{property.title}</span> has been submitted.
            The seller needs to verify and confirm receipt before ownership is transferred to you.
          </p>

          <div className="mt-6 mx-auto max-w-sm rounded-[22px] border border-amber-200 bg-amber-50 p-5 text-left">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-amber-700">Payment details</p>
            <div className="mt-3 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-textDim">Method</span>
                <span className="font-semibold capitalize text-textMain">{property.payment_method || "card"}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-textDim">Property</span>
                <span className="font-semibold text-textMain">{property.area_name}, {property.city}</span>
              </div>
              {property.visit_slot ? (
                <div className="flex justify-between text-sm">
                  <span className="text-textDim">Visit slot</span>
                  <span className="font-semibold text-textMain">
                    {new Date(property.visit_slot).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              ) : null}
              <div className="flex justify-between text-sm">
                <span className="text-textDim">Status</span>
                <span className="font-semibold text-amber-700">Pending seller approval</span>
              </div>
              {hoursLeft !== null ? (
                <div className="mt-2 border-t border-amber-200 pt-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-textDim">Auto-refund in</span>
                    <span className={`font-bold ${hoursLeft <= 4 ? "text-rose-600" : "text-amber-700"}`}>
                      {hoursLeft === 0 ? "Expiring soon" : `~${hoursLeft}h`}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-textDim">
                    If the seller does not respond within 24 hours, your payment is automatically refunded.
                  </p>
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" className="btn-primary px-5 py-2.5" onClick={() => navigate("/app/profile")}>
              Go to My Profile
            </button>
            <button type="button" className="btn-secondary px-5 py-2.5" onClick={() => navigate("/app")}>
              Go to Dashboard
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <header className="hero-surface reveal-up p-5 text-white sm:p-6">
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="link-chip border-white/16 bg-white/10 text-white">Ownership dashboard</p>
            <h1 className="hero-title mt-4 text-white">You Own This Property</h1>
            <p className="body-copy-light mt-3 max-w-2xl">
              This property is now officially yours. Review your agreement, ownership status, and home summary from one cleaner owner workspace.
            </p>
          </div>

          <div className="hero-glass-card max-w-sm p-4">
            <p className="eyebrow-text-light">Owned home</p>
            <p className="mt-2 text-xl font-semibold text-white">{property.title}</p>
            <p className="mt-2 text-sm text-blue-50/72">
              {property.area_name}, {property.city}
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="hero-glass-card p-4">
            <p className="eyebrow-text-light">Status</p>
            <p className="stat-value text-white">Owned</p>
          </div>
          <div className="hero-glass-card p-4">
            <p className="eyebrow-text-light">Purchase date</p>
            <p className="text-lg font-semibold text-white">{formatOwnershipDate(property.purchased_at)}</p>
          </div>
          <div className="hero-glass-card p-4">
            <p className="eyebrow-text-light">Payment method</p>
            <p className="text-lg font-semibold capitalize text-white">{property.payment_method || "Card"}</p>
          </div>
          <div className="hero-glass-card p-4">
            <p className="eyebrow-text-light">Agreement</p>
            <p className="text-lg font-semibold text-white">{property.agreement_url ? "Ready" : "Preparing"}</p>
          </div>
        </div>
      </header>

      <div className="grid gap-4 xl:grid-cols-[1.08fr_0.92fr]">
        <article className="panel overflow-hidden p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="eyebrow-text">Property summary</p>
              <h2 className="card-title mt-2">{property.title}</h2>
              <p className="body-copy mt-2">
                {property.area_name}, {property.city} | {property.bhk} BHK | {property.square_feet} sqft
              </p>
            </div>
            <div className="rounded-[20px] border border-[#dce8fb] bg-[#f7fbff] px-4 py-3 text-right">
              <p className="eyebrow-text">Asset value</p>
              <p className="mt-2 text-2xl font-semibold text-textMain">{formatCompactCurrency(property.price)}</p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-slate-100">
              {displayImages[0] ? (
                <img src={displayImages[0]} alt={`${property.title} main`} className="h-[320px] w-full object-cover md:h-[420px]" />
              ) : (
                <div className="h-[320px] w-full bg-panelSoft md:h-[420px]" />
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {[displayImages[1], displayImages[2]].map((image, index) => (
                <button
                  key={image || `owned-gallery-${index}`}
                  type="button"
                  onClick={() => {
                    if (image) {
                      setSelectedImage(image);
                    }
                  }}
                  className="overflow-hidden rounded-[22px] border border-slate-200 bg-slate-100"
                >
                  {image ? (
                    <img src={image} alt={`${property.title} preview ${index + 2}`} className="h-[154px] w-full object-cover md:h-[200px]" />
                  ) : (
                    <div className="h-[154px] w-full bg-panelSoft md:h-[200px]" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {displayImages.length > 1 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {displayImages.map((image, index) => (
                <button
                  key={image}
                  type="button"
                  onClick={() => setSelectedImage(image)}
                  className={`overflow-hidden rounded-[16px] border transition ${
                    selectedImage === image ? "border-[#7eb4ff] shadow-[0_10px_24px_rgba(23,105,255,0.16)]" : "border-slate-200"
                  }`}
                >
                  <img src={image} alt={`${property.title} thumbnail ${index + 1}`} className="h-16 w-20 object-cover" />
                </button>
              ))}
            </div>
          ) : null}

          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
              <p className="eyebrow-text">Bedrooms</p>
              <p className="mt-2 text-lg font-semibold text-textMain">{property.bhk}</p>
            </div>
            <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
              <p className="eyebrow-text">Bathrooms</p>
              <p className="mt-2 text-lg font-semibold text-textMain">{property.bathrooms}</p>
            </div>
            <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
              <p className="eyebrow-text">Area</p>
              <p className="mt-2 text-lg font-semibold text-textMain">{property.square_feet} sqft</p>
            </div>
            <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
              <p className="eyebrow-text">Price paid</p>
              <p className="mt-2 text-lg font-semibold text-textMain">{formatCurrency(property.price)}</p>
            </div>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-textDim">{property.description}</p>

          {Array.isArray(property.lifestyle_tags) && property.lifestyle_tags.length ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {property.lifestyle_tags.map((tag) => (
                <span key={tag} className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-textDim">
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
        </article>

        <div className="space-y-4">
          <article className="panel p-4 sm:p-5">
            <p className="eyebrow-text">Ownership status</p>
            <h2 className="card-title mt-2">Everything is confirmed</h2>
            <p className="body-copy mt-2">
              Your purchase is complete and this home now sits inside your owned portfolio with agreement access ready below.
            </p>

            <div className="mt-5 space-y-3">
              <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-[16px] bg-emerald-100 text-emerald-700">
                    <CheckCircle />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-textMain">Status</p>
                    <p className="mt-1 text-sm text-textDim">Owned and recorded in your account</p>
                  </div>
                </div>
              </div>

              <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-[16px] bg-sky-100 text-sky-700">
                    <Calendar />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-textMain">Purchase date</p>
                    <p className="mt-1 text-sm text-textDim">{formatOwnershipDate(property.purchased_at)}</p>
                  </div>
                </div>
              </div>

              <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-[16px] bg-amber-100 text-amber-700">
                    <DocumentText />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-textMain">Payment method</p>
                    <p className="mt-1 text-sm capitalize text-textDim">{property.payment_method || "card"}</p>
                  </div>
                </div>
              </div>
            </div>
          </article>

          <article className="panel p-4 sm:p-5">
            <p className="eyebrow-text">Owner actions</p>
            <h2 className="card-title mt-2">Next steps</h2>
            <p className="body-copy mt-2">
              Jump back to your owned portfolio or return to the main dashboard without reopening the buyer flow.
            </p>

            <div className="mt-5 grid gap-3">
              <button type="button" className="btn-primary w-full px-5 py-3" onClick={() => navigate("/app/profile")}>
                Go to My Properties
              </button>
              <button type="button" className="btn-secondary w-full px-5 py-3" onClick={() => navigate("/app")}>
                Go to Dashboard
              </button>
              <button type="button" className="btn-secondary w-full px-5 py-3" onClick={() => navigate("/app/search")}>
                Browse More Homes
              </button>
            </div>
          </article>

          <article className="panel p-4 sm:p-5">
            <p className="eyebrow-text">Owner note</p>
            <div className="mt-4 flex items-start gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[18px] bg-[linear-gradient(135deg,rgba(23,105,255,0.12)_0%,rgba(19,163,179,0.18)_100%)] text-[#1453cf]">
                <Home />
              </span>
              <div>
                <p className="text-base font-semibold text-textMain">Your buyer journey is complete</p>
                <p className="mt-2 text-sm leading-relaxed text-textDim">
                  The purchase workspace has been replaced with this ownership dashboard so agreement access and home records stay easy to find.
                </p>
              </div>
            </div>
          </article>
        </div>
      </div>

      <AgreementViewer
        agreementUrl={property.agreement_url}
        title="Property Agreement"
        description="Open the signed agreement in a new tab or download a copy for your records."
      />

      <ErrorText message={error} />
    </section>
  );
}

export default OwnedProperty;
