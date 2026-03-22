import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import EmptyState from "../components/EmptyState";
import ErrorText from "../components/ErrorText";
import { useAuth } from "../context/AuthContext";
import { updateProfile } from "../services/authService";
import { getComparedHomes, subscribeComparedHomes } from "../services/compareHomes";
import { getMyEmiApplications } from "../services/emiService";
import { getPropertyNotes, subscribePropertyNotes } from "../services/propertyNotes";
import { getPurchasedProperties, getRecentlyViewed, searchProperties } from "../services/propertyService";
import { resolveAssetUrl } from "../utils/assetUrl";
import { formatCurrency } from "../utils/formatters";
import { getPropertyRoute } from "../utils/propertyRouting";
import { getVisitPlans, subscribeVisitPlans } from "../services/visitPlanner";
import { sanitizeDigitsInput, sanitizeTextInput } from "../utils/sanitizeInput";

function formatDateLabel(value) {
  if (!value) return "No activity yet";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function formatDateTimeLabel(value) {
  if (!value) return "No slot selected";
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function getPrimaryImage(property) {
  return property?.gallery_image_urls?.[0] || property?.image_url || "";
}

function StatCard({ label, value, hint, tone = "light" }) {
  const cardClass =
    tone === "dark"
      ? "hero-glass-card text-white"
      : "rounded-[22px] border border-[#dce8fb] bg-white text-textMain";
  const hintClass = tone === "dark" ? "text-blue-50/72" : "text-textDim";

  return (
    <div className={`min-w-0 p-4 shadow-[0_12px_28px_rgba(14,39,80,0.08)] ${cardClass}`}>
      <p className={tone === "dark" ? "eyebrow-text-light" : "eyebrow-text"}>{label}</p>
      <p className="metric-value text-inherit">{value}</p>
      <p className={`mt-1.5 break-words text-sm ${hintClass}`}>{hint}</p>
    </div>
  );
}

function PropertyListRow({ property, tag, onOpen }) {
  const publicBaseUrl = import.meta.env.VITE_API_PUBLIC_BASE_URL;
  const image = getPrimaryImage(property);

  return (
    <button
      type="button"
      onClick={() => onOpen(property)}
      className="group grid w-full grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-[20px] border border-[#dce8fb] bg-white px-3 py-3 text-left shadow-[0_10px_24px_rgba(14,39,80,0.06)] transition hover:-translate-y-0.5 hover:border-[#94beff] sm:grid-cols-[auto_minmax(0,1fr)_auto]"
    >
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[16px] bg-gradient-to-br from-[#d8e8ff] via-[#eff6ff] to-[#ddf4f0] sm:h-[4.5rem] sm:w-[4.5rem]">
        {image ? <img src={resolveAssetUrl(image, publicBaseUrl)} alt={property.title} className="h-full w-full object-cover" /> : null}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="line-clamp-1 text-sm font-semibold text-textMain sm:text-base">{property.title}</p>
            <p className="mt-1 text-sm text-textDim">
              {property.area_name}, {property.city}
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-[#dbe7fb] bg-[#f4f8ff] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#55749e]">
            {tag}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2 text-xs text-textDim">
          <span className="rounded-full bg-[#eef5ff] px-2 py-1">{property.bhk} BHK</span>
          <span className="rounded-full bg-[#eef5ff] px-2 py-1">{property.bathrooms} baths</span>
          <span className="rounded-full bg-[#eef5ff] px-2 py-1">{property.square_feet} sqft</span>
        </div>
      </div>
      <div className="col-span-2 border-t border-[#e8f0fc] pt-2 text-left sm:col-span-1 sm:border-0 sm:pt-0 sm:text-right">
        <p className="text-sm font-bold text-textMain sm:text-base">{formatCurrency(property.price)}</p>
      </div>
    </button>
  );
}

function EmiApplicationRow({ application, onOpen }) {
  if (!application?.property?.id) {
    return null;
  }

  const property = application.property;
  const statusClasses =
    application.status === "approved" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700";

  return (
    <button
      type="button"
      onClick={() => onOpen(property)}
      className="group grid w-full grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-[20px] border border-[#dce8fb] bg-white px-4 py-4 text-left shadow-[0_10px_24px_rgba(14,39,80,0.06)] transition hover:-translate-y-0.5 hover:border-[#94beff]"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="line-clamp-1 text-sm font-semibold text-textMain sm:text-base">{property.title}</p>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${statusClasses}`}>
            {application.status}
          </span>
        </div>
        <p className="mt-1 text-sm text-textDim">
          {property.area_name}, {property.city}
        </p>
        <p className="mt-2 text-xs text-[#6282aa]">
          {formatCurrency(application.monthly_emi)} / month | {application.tenure} months | {application.interest_rate}% interest
        </p>
      </div>
      <div className="text-right">
        <p className="text-sm font-bold text-textMain">{formatCurrency(application.loan_amount)}</p>
        <p className="mt-1 text-xs text-textDim">{formatDateLabel(application.created_at)}</p>
      </div>
    </button>
  );
}

function PropertyStripCard({ property, onOpen }) {
  const publicBaseUrl = import.meta.env.VITE_API_PUBLIC_BASE_URL;
  const image = getPrimaryImage(property);

  return (
    <button
      type="button"
      onClick={() => onOpen(property)}
      className="group min-w-0 overflow-hidden rounded-[20px] border border-[#dce8fb] bg-white text-left shadow-[0_10px_24px_rgba(14,39,80,0.06)] transition hover:-translate-y-1 hover:border-[#94beff]"
    >
      <div className="relative h-32 overflow-hidden sm:h-36">
        {image ? (
          <img src={resolveAssetUrl(image, publicBaseUrl)} alt={property.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-[#d8e8ff] via-[#eff6ff] to-[#ddf4f0]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f315f]/68 via-transparent to-transparent" />
        <div className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] truncate rounded-full bg-white/92 px-3 py-1 text-xs font-semibold text-[#21406a]">
          {formatCurrency(property.price)}
        </div>
      </div>
      <div className="p-3">
        <p className="line-clamp-2 text-sm font-semibold text-textMain sm:text-base">{property.title}</p>
        <p className="mt-1 text-sm text-textDim">
          {property.area_name}, {property.city}
        </p>
      </div>
    </button>
  );
}

function ProfilePage() {
  const { user, syncUser } = useAuth();
  const navigate = useNavigate();

  const [profileForm, setProfileForm] = useState({ name: user?.name || "", phone: user?.phone || "", address: user?.address || "" });
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [purchasedHomes, setPurchasedHomes] = useState([]);
  const [emiApplications, setEmiApplications] = useState([]);
  const [marketFeed, setMarketFeed] = useState([]);
  const [visitPlans, setVisitPlans] = useState([]);
  const [compareHomes, setCompareHomes] = useState([]);
  const [propertyNotes, setPropertyNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    setProfileForm({ name: user?.name || "", phone: user?.phone || "", address: user?.address || "" });
  }, [user?.name, user?.phone, user?.address]);

  useEffect(() => {
    async function loadProfileWorkspace() {
      setLoading(true);
      setError("");

      try {
        const [recentResult, purchasedResult, emiResult, marketResult] = await Promise.allSettled([
          getRecentlyViewed(),
          getPurchasedProperties(6),
          getMyEmiApplications({ limit: 6 }),
          searchProperties({ page: 1, limit: 9, sort_by: "most_viewed" })
        ]);

        setRecentlyViewed(recentResult.status === "fulfilled" ? recentResult.value || [] : []);
        setPurchasedHomes(purchasedResult.status === "fulfilled" ? purchasedResult.value || [] : []);
        setEmiApplications(emiResult.status === "fulfilled" ? emiResult.value || [] : []);
        setMarketFeed(marketResult.status === "fulfilled" ? marketResult.value?.items || [] : []);

        if (
          recentResult.status === "rejected" ||
          purchasedResult.status === "rejected" ||
          emiResult.status === "rejected" ||
          marketResult.status === "rejected"
        ) {
          setError("Some profile data could not be loaded. The main workspace is still available.");
        }
      } finally {
        setLoading(false);
      }
    }

    loadProfileWorkspace();
  }, []);

  useEffect(() => {
    function syncVisitPlans() {
      setVisitPlans(getVisitPlans(user?.id));
    }

    syncVisitPlans();
    return subscribeVisitPlans(syncVisitPlans);
  }, [user?.id]);

  useEffect(() => {
    function syncCompareHomes() {
      setCompareHomes(getComparedHomes(user?.id));
    }

    syncCompareHomes();
    return subscribeComparedHomes(syncCompareHomes);
  }, [user?.id]);

  useEffect(() => {
    function syncPropertyNotes() {
      setPropertyNotes(getPropertyNotes(user?.id));
    }

    syncPropertyNotes();
    return subscribePropertyNotes(syncPropertyNotes);
  }, [user?.id]);

  const spotlightHomes = useMemo(() => {
    const seen = new Set();
    return [...recentlyViewed, ...marketFeed].filter((property) => {
      if (!property?.id || seen.has(property.id)) return false;
      seen.add(property.id);
      return true;
    });
  }, [marketFeed, recentlyViewed]);

  const profileCompletion = useMemo(() => {
    const fields = [user?.name, user?.email, user?.phone, user?.address];
    return Math.round((fields.filter(Boolean).length / fields.length) * 100);
  }, [user?.email, user?.name, user?.phone, user?.address]);

  const isProfileIncomplete = !user?.address;
  const heroProperty = spotlightHomes[0];

  function openProperty(property) {
    navigate(getPropertyRoute(property, user?.id));
  }

  async function onProfileSave(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      if (!/^\d{10}$/.test(profileForm.phone)) {
        throw new Error("Mobile number must be exactly 10 digits.");
      }

      const updatedUser = await updateProfile(profileForm);
      syncUser(updatedUser);
      setSuccess("Profile updated successfully.");
    } catch (apiError) {
      setError(apiError?.response?.data?.detail || apiError?.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4">
      {isProfileIncomplete && (
        <div className="reveal-up flex flex-wrap items-center justify-between gap-4 rounded-[22px] border-2 border-[#0f6ef6]/30 bg-gradient-to-r from-[#eef5ff] via-white to-[#f0f9ff] p-4 shadow-[0_8px_24px_rgba(15,110,246,0.08)] sm:p-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#0f6ef6]">Complete your profile</p>
            <p className="mt-1 text-base font-semibold text-textMain">Add your location to personalise your experience</p>
            <p className="mt-0.5 text-sm text-textDim">Your address helps us show relevant homes and set your buyer location on the dashboard.</p>
          </div>
          <a href="#profile-form" className="shrink-0 rounded-full bg-[#0f6ef6] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0d5fd8]">
            Complete now →
          </a>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.18fr_0.82fr]">
        <article className="hero-surface p-4 text-white sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <p className="eyebrow-text-light">Your account</p>
              <h1 className="hero-title mt-3 text-white">
                Welcome back, {user?.name || "User"}
              </h1>
              <p className="body-copy-light mt-3 max-w-xl">
                Track your recent activity, visit plans, and decision notes from one clean workspace.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => navigate("/app/search")} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#133c70]">
                Explore homes
              </button>
              <button type="button" onClick={() => navigate("/app/add-property")} className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-white">
                List property
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
            <StatCard label="Viewed homes" value={recentlyViewed.length} hint="Recent visits" tone="dark" />
            <StatCard label="Bought homes" value={purchasedHomes.length} hint={purchasedHomes.length ? "Owned portfolio" : "No purchases yet"} tone="dark" />
            <StatCard label="EMI homes" value={emiApplications.length} hint={`${emiApplications.filter((item) => item.status === "approved").length} approved`} tone="dark" />
            <StatCard label="Visit plans" value={visitPlans.filter((item) => item.status === "planned").length} hint="Upcoming property tours" tone="dark" />
            <StatCard label="Compare tray" value={compareHomes.length} hint="Homes ready to compare" tone="dark" />
            <StatCard label="Decision notes" value={propertyNotes.length} hint="Saved insights" tone="dark" />
          </div>
        </article>

        <article className="panel p-4 sm:p-5">
          <p className="eyebrow-text">Account card</p>
          <div className="mt-4 flex items-center gap-4">
            <div className="grid h-16 w-16 place-items-center rounded-[20px] bg-gradient-to-br from-[#163fae] to-[#11728a] text-2xl font-semibold text-white">
              {(user?.name || "U")
                .split(" ")
                .map((part) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div>
              <p className="text-xl font-semibold text-textMain">{user?.name || "User"}</p>
              <p className="mt-1 text-sm uppercase tracking-[0.14em] text-textDim">{user?.role || "user"} account</p>
            </div>
          </div>

          <div className="mt-5 rounded-[22px] border border-[#dce7fb] bg-[#f7fbff] px-4 py-3">
              <p className="eyebrow-text">Email</p>
            <p className="mt-1 text-base font-semibold text-textMain">{user?.email}</p>
          </div>

          <div className="mt-3 rounded-[22px] border border-[#dce7fb] bg-[#f7fbff] px-4 py-3">
            <p className="eyebrow-text">Location</p>
            {user?.address ? (
              <p className="mt-1 text-base font-semibold text-textMain">{user.address}</p>
            ) : (
              <a href="#profile-form" className="mt-1 inline-block text-sm font-semibold text-[#0f6ef6] hover:underline">+ Add your location</a>
            )}
          </div>

          <div className="mt-4 rounded-[22px] border border-[#dce7fb] bg-[#f7fbff] px-4 py-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-textDim">Profile completion</span>
              <span className="font-semibold text-textMain">{profileCompletion}%</span>
            </div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-[#dbe7fb]">
              <div className="h-full rounded-full bg-[linear-gradient(90deg,#0f6ef6_0%,#59c6ff_100%)]" style={{ width: `${profileCompletion}%` }} />
            </div>
          </div>

          <p className="mt-4 text-sm text-textDim">
            Last activity: {formatDateLabel(heroProperty?.created_at)}
          </p>
        </article>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.16fr_0.84fr]">
        <article className="panel p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="eyebrow-text">Activity</p>
              <h2 className="card-title mt-2">Recent property activity</h2>
            </div>
            <button type="button" onClick={() => navigate("/app/search")} className="btn-secondary px-4 py-2.5">
              Browse market
            </button>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-textMain">Recently viewed</h3>
                <span className="chip">{recentlyViewed.length}</span>
              </div>
              {recentlyViewed.length ? (
                <div className="space-y-3">
                  {recentlyViewed.slice(0, 4).map((property) => (
                    <PropertyListRow key={property.id} property={property} tag="Viewed" onOpen={openProperty} />
                  ))}
                </div>
              ) : (
                <EmptyState title="No recent views" description="Open homes from the search page and they will appear here." />
              )}
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-textMain">Bought homes</h3>
                <span className="chip">{purchasedHomes.length}</span>
              </div>
              {purchasedHomes.length ? (
                <div className="space-y-3">
                  {purchasedHomes.slice(0, 4).map((property) => (
                    <PropertyListRow
                      key={property.id}
                      property={property}
                      tag={property.status === "pending_seller_approval" ? "⏳ Pending" : "\u{1F3E1} Owned"}
                      onOpen={openProperty}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState title="No bought homes yet" description="Completed card and cash purchases will appear here." />
              )}
            </div>
          </div>
        </article>

        <article id="profile-form" className="panel p-4 sm:p-5">
          <h2 className="card-title mt-2">Edit your account</h2>

          <form className="mt-6 space-y-4" onSubmit={onProfileSave}>
            <div>
              <label className="label">Full name</label>
              <input
                className="input"
                value={profileForm.name}
                onChange={(event) => setProfileForm((prev) => ({ ...prev, name: sanitizeTextInput(event.target.value, 80) }))}
                placeholder="Enter full name"
                required
              />
            </div>
            <div>
              <label className="label">Phone</label>
              <input
                className="input"
                value={profileForm.phone}
                onChange={(event) => setProfileForm((prev) => ({ ...prev, phone: sanitizeDigitsInput(event.target.value, 10) }))}
                placeholder="10-digit mobile number"
                maxLength={10}
                required
              />
            </div>
            <div>
              <label className="label">Address</label>
              <input
                className="input"
                value={profileForm.address}
                onChange={(event) => setProfileForm((prev) => ({ ...prev, address: sanitizeTextInput(event.target.value, 200) }))}
                placeholder="Your city or full address"
              />
            </div>

            {success ? <p className="status-note success">{success}</p> : null}

            <button className="btn-primary w-full" type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save profile"}
            </button>
          </form>
        </article>
      </div>

      <article className="panel p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow-text">Shortlist</p>
            <h2 className="card-title mt-2">Homes you should revisit</h2>
          </div>
          <button type="button" onClick={() => navigate("/app/search")} className="btn-secondary px-4 py-2.5">
            Compare homes
          </button>
        </div>

        {spotlightHomes.length ? (
          <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {spotlightHomes.slice(0, 3).map((property) => (
              <PropertyStripCard key={property.id} property={property} onOpen={openProperty} />
            ))}
          </div>
        ) : (
          <div className="mt-6">
            <EmptyState title="No shortlist yet" description="Start browsing and the homes worth revisiting will appear here." />
          </div>
        )}
      </article>

      <div className="grid gap-4 xl:grid-cols-2">
        <article className="panel p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="eyebrow-text">EMI workspace</p>
              <h2 className="card-title mt-2">My EMI properties</h2>
            </div>
            <span className="chip">{emiApplications.length}</span>
          </div>

          {emiApplications.length ? (
            <div className="mt-5 space-y-3">
              {emiApplications.slice(0, 4).map((application) => (
                <EmiApplicationRow key={application.id} application={application} onOpen={openProperty} />
              ))}
            </div>
          ) : (
            <div className="mt-5">
              <EmptyState title="No EMI applications yet" description="Loan-based reservations and approvals will appear here." />
            </div>
          )}
        </article>

        <article className="panel p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="eyebrow-text">Visit planner</p>
              <h2 className="card-title mt-2">Upcoming visits</h2>
            </div>
            <button type="button" onClick={() => navigate("/app/search")} className="btn-secondary px-4 py-2.5">
              Browse homes
            </button>
          </div>

          {visitPlans.length ? (
            <div className="mt-5 space-y-3">
              {visitPlans.slice(0, 4).map((plan) => (
                <button
                  key={plan.propertyId}
                  type="button"
                  onClick={() => navigate(getPropertyRoute(plan.property || { id: plan.propertyId }, user?.id))}
                  className="w-full rounded-[20px] border border-[#dce8fb] bg-white px-4 py-4 text-left shadow-[0_10px_24px_rgba(14,39,80,0.06)] transition hover:-translate-y-0.5 hover:border-[#94beff]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="line-clamp-1 text-sm font-semibold text-textMain sm:text-base">{plan.property?.title || "Scheduled visit"}</p>
                      <p className="mt-1 text-sm text-textDim">
                        {plan.property?.area_name}, {plan.property?.city}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${plan.status === "visited" ? "bg-emerald-100 text-emerald-700" : "bg-sky-100 text-sky-700"}`}>
                      {plan.status}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-textDim">
                    <span className="rounded-full bg-[#eef5ff] px-2 py-1">{formatDateTimeLabel(plan.visitAt)}</span>
                    <span className="rounded-full bg-[#eef5ff] px-2 py-1">{plan.priority}</span>
                  </div>
                  {plan.note ? <p className="line-clamp-2 mt-3 text-sm text-textDim">{plan.note}</p> : null}
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-5">
              <EmptyState title="No visit plans yet" description="Open a property and save a visit plan to see it here." />
            </div>
          )}
        </article>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <article className="panel p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="eyebrow-text">Market picks</p>
              <h2 className="card-title mt-2">Trending homes to compare</h2>
            </div>
            <span className="chip">{marketFeed.length}</span>
          </div>

          {marketFeed.length ? (
            <div className="mt-5 space-y-3">
              {marketFeed.slice(0, 4).map((property) => (
                <PropertyListRow key={property.id} property={property} tag="Trending" onOpen={openProperty} />
              ))}
            </div>
          ) : (
            <div className="mt-5">
              <EmptyState title="No market picks yet" description="Top listings will appear here once the market feed is loaded." />
            </div>
          )}
        </article>

        <article className="panel p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="eyebrow-text">Decision notes</p>
              <h2 className="card-title mt-2">Your latest notes</h2>
            </div>
            <span className="chip">{propertyNotes.length}</span>
          </div>

          {propertyNotes.length ? (
            <div className="mt-5 space-y-3">
              {propertyNotes.slice(0, 4).map((entry) => (
                <button
                  key={entry.propertyId}
                  type="button"
                  onClick={() => navigate(getPropertyRoute(entry.property || { id: entry.propertyId }, user?.id))}
                  className="w-full rounded-[20px] border border-[#dce8fb] bg-white px-4 py-4 text-left shadow-[0_10px_24px_rgba(14,39,80,0.06)] transition hover:-translate-y-0.5 hover:border-[#94beff]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="line-clamp-1 text-sm font-semibold text-textMain sm:text-base">{entry.property.title}</p>
                      <p className="mt-1 text-sm text-textDim">
                        {entry.property.area_name}, {entry.property.city}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                      {entry.rating}/5
                    </span>
                  </div>
                  <p className="line-clamp-3 mt-3 text-sm text-textDim">{entry.note}</p>
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-5">
              <EmptyState title="No decision notes yet" description="Save private notes from the property details page." />
            </div>
          )}
        </article>
      </div>

      <ErrorText message={error} />

      {loading ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="h-44 animate-pulse rounded-[24px] border border-slate-200 bg-white/70" />
          ))}
        </div>
      ) : null}
    </section>
  );
}

export default ProfilePage;
