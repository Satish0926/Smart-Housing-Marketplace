import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import EmptyState from "../components/EmptyState";
import ErrorText from "../components/ErrorText";
import PropertyCardSkeleton from "../components/PropertyCardSkeleton";
import { getComparedHomes, subscribeComparedHomes } from "../services/compareHomes";
import { getMyEmiApplications } from "../services/emiService";
import { useAuth } from "../context/AuthContext";
import { resolveAssetUrl } from "../utils/assetUrl";
import { formatCompactCurrency, formatCurrency } from "../utils/formatters";
import { getPropertyRoute } from "../utils/propertyRouting";
import { getSavedHomes, subscribeSavedHomes } from "../services/savedHomes";
import { getVisitPlans, subscribeVisitPlans } from "../services/visitPlanner";
import { getPendingApprovals, getPurchasedProperties, getTrendingProperties, searchProperties } from "../services/propertyService";

const cityShortcuts = ["Visakhapatnam", "Vijayawada", "Tirupati", "Guntur", "Hyderabad", "Bengaluru"];

function formatVisitDate(value) {
  if (!value) return "No slot";
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function formatShortDate(value) {
  if (!value) return "No recent activity";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function getPrimaryImage(property) {
  return property?.gallery_image_urls?.[0] || property?.image_url || "";
}

function DashboardMetric({ label, value, detail, dark = false, delay = 0 }) {
  return (
    <div
      className={`reveal-up min-w-0 p-4 shadow-[0_12px_28px_rgba(14,39,80,0.08)] ${
        dark ? "hero-glass-card text-white" : "rounded-[20px] border border-[#dce8fb] bg-white text-textMain"
      }`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <p className={`${dark ? "eyebrow-text-light" : "eyebrow-text"}`}>{label}</p>
      <p className="metric-value text-inherit">{value}</p>
      <p className={`mt-1.5 break-words text-sm ${dark ? "text-blue-50/72" : "text-textDim"}`}>{detail}</p>
    </div>
  );
}

function MarketSignalRow({ property, index, onOpen }) {
  const publicBaseUrl = import.meta.env.VITE_API_PUBLIC_BASE_URL;
  const image = getPrimaryImage(property);

  return (
    <button
      type="button"
      onClick={() => onOpen(property)}
      className="reveal-up group grid w-full grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-3 rounded-[18px] border border-[#dce8fb] bg-white px-3 py-3 text-left shadow-[0_10px_22px_rgba(14,39,80,0.05)] transition hover:-translate-y-0.5 hover:border-[#94beff] sm:grid-cols-[auto_auto_minmax(0,1fr)_auto]"
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#edf5ff] text-xs font-bold text-[#0f6ef6]">
        {String(index + 1).padStart(2, "0")}
      </div>
      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[14px] bg-gradient-to-br from-[#d8e8ff] via-[#eff6ff] to-[#ddf4f0]">
        {image ? <img src={resolveAssetUrl(image, publicBaseUrl)} alt={property.title} className="h-full w-full object-cover" /> : null}
      </div>
      <div className="min-w-0">
        <p className="line-clamp-1 text-sm font-semibold text-textMain">{property.title}</p>
        <p className="mt-1 text-xs text-textDim">
          {property.area_name}, {property.city}
        </p>
      </div>
      <div className="col-span-3 border-t border-[#e8f0fc] pt-2 text-left sm:col-span-1 sm:border-0 sm:pt-0 sm:text-right">
        <p className="text-sm font-semibold text-textMain">{formatCurrency(property.price)}</p>
        <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-[#6282aa]">{property.view_count || 0} views</p>
      </div>
    </button>
  );
}

function PortfolioHomeRow({ property, index, tag, meta, onOpen }) {
  const publicBaseUrl = import.meta.env.VITE_API_PUBLIC_BASE_URL;
  const image = getPrimaryImage(property);

  return (
    <button
      type="button"
      onClick={() => onOpen(property)}
      className="reveal-up grid w-full grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-3 rounded-[18px] border border-[#dce8fb] bg-white px-3 py-3 text-left shadow-[0_10px_22px_rgba(14,39,80,0.05)] transition hover:-translate-y-0.5 hover:border-[#94beff] sm:grid-cols-[auto_auto_minmax(0,1fr)_auto]"
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[14px] bg-gradient-to-br from-[#d8e8ff] via-[#eff6ff] to-[#ddf4f0]">
        {image ? <img src={resolveAssetUrl(image, publicBaseUrl)} alt={property.title} className="h-full w-full object-cover" /> : null}
      </div>
      <span className="grid h-8 min-w-[3.1rem] shrink-0 place-items-center rounded-full bg-[#eef5ff] px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#456994]">
        {tag}
      </span>
      <div className="min-w-0">
        <p className="line-clamp-1 text-sm font-semibold text-textMain">{property.title}</p>
        <p className="mt-1 text-xs text-textDim">
          {property.area_name}, {property.city}
        </p>
        <p className="mt-1 text-xs text-[#6282aa]">{meta}</p>
      </div>
      <div className="col-span-3 border-t border-[#e8f0fc] pt-2 text-left sm:col-span-1 sm:border-0 sm:pt-0 sm:text-right">
        <p className="text-sm font-semibold text-textMain">{formatCurrency(property.price)}</p>
      </div>
    </button>
  );
}

function EmiApplicationRow({ application, index, onOpen }) {
  if (!application?.property?.id) {
    return null;
  }

  const statusLabel = application.status === "approved" ? "Approved" : "Review";
  const statusClasses =
    application.status === "approved" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700";

  return (
    <button
      type="button"
      onClick={() => onOpen(application.property)}
      className="reveal-up grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[18px] border border-[#dce8fb] bg-white px-4 py-4 text-left shadow-[0_10px_22px_rgba(14,39,80,0.05)] transition hover:-translate-y-0.5 hover:border-[#94beff]"
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="line-clamp-1 text-sm font-semibold text-textMain">{application.property.title}</p>
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${statusClasses}`}>
            {statusLabel}
          </span>
        </div>
        <p className="mt-1 text-xs text-textDim">
          {application.property.area_name}, {application.property.city}
        </p>
        <p className="mt-2 text-xs text-[#6282aa]">
          {formatCurrency(application.monthly_emi)} / month | {application.tenure} months | {application.interest_rate}% interest
        </p>
      </div>
      <div className="text-right">
        <p className="text-sm font-semibold text-textMain">{formatCurrency(application.loan_amount)}</p>
        <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-[#6282aa]">
          {formatShortDate(application.created_at)}
        </p>
      </div>
    </button>
  );
}

function DashboardListingCard({ property, index, onOpen }) {
  const publicBaseUrl = import.meta.env.VITE_API_PUBLIC_BASE_URL;
  const image = getPrimaryImage(property);

  return (
    <article
      className="reveal-up group min-w-0 overflow-hidden rounded-[20px] border border-[#dce8fb] bg-white shadow-[0_12px_26px_rgba(14,39,80,0.06)] transition hover:-translate-y-1 hover:border-[#94beff]"
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <button type="button" onClick={() => onOpen(property)} className="block w-full text-left">
        <div className="relative h-36 overflow-hidden">
          {image ? (
            <img src={resolveAssetUrl(image, publicBaseUrl)} alt={property.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-[#d8e8ff] via-[#eff6ff] to-[#ddf4f0]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#10294e]/70 via-transparent to-transparent" />
          <div className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] truncate rounded-full bg-white/92 px-3 py-1 text-[11px] font-semibold text-[#183a68]">
            {formatCurrency(property.price)}
          </div>
        </div>
        <div className="space-y-3 p-4">
          <div>
            <p className="line-clamp-2 text-base font-semibold text-textMain">{property.title}</p>
            <p className="mt-1 text-sm text-textDim">
              {property.area_name}, {property.city}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-[11px] text-textDim">
            <span className="rounded-[10px] bg-[#eef5ff] px-2 py-1 text-center font-semibold">{property.bhk} BHK</span>
            <span className="rounded-[10px] bg-[#eef5ff] px-2 py-1 text-center font-semibold">{property.bathrooms} baths</span>
            <span className="rounded-[10px] bg-[#eef5ff] px-2 py-1 text-center font-semibold">{property.square_feet} sqft</span>
          </div>
        </div>
      </button>
    </article>
  );
}

function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const publicBaseUrl = import.meta.env.VITE_API_PUBLIC_BASE_URL;

  const [properties, setProperties] = useState([]);
  const [trending, setTrending] = useState([]);
  const [purchased, setPurchased] = useState([]);
  const [emiProperties, setEmiProperties] = useState([]);
  const [savedHomes, setSavedHomes] = useState([]);
  const [visitPlans, setVisitPlans] = useState([]);
  const [compareHomes, setCompareHomes] = useState([]);
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [location, setLocation] = useState("");

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setError("");

      try {
        const [listingResult, trendingResult, purchasedResult, emiResult, pendingResult] = await Promise.allSettled([
          searchProperties({ page: 1, limit: 9, sort_by: "newest" }),
          getTrendingProperties(5),
          getPurchasedProperties(4),
          getMyEmiApplications({ limit: 4 }),
          getPendingApprovals()
        ]);

        const listingResponse = listingResult.status === "fulfilled" ? listingResult.value : { items: [] };
        const trendingResponse = trendingResult.status === "fulfilled" ? trendingResult.value : [];
        const purchasedResponse = purchasedResult.status === "fulfilled" ? purchasedResult.value : [];
        const emiResponse = emiResult.status === "fulfilled" ? emiResult.value : [];
        const pendingResponse = pendingResult.status === "fulfilled" ? pendingResult.value : [];

        setProperties(listingResponse.items || []);
        setTrending((trendingResponse?.length ? trendingResponse : listingResponse.items || []).slice(0, 5));
        setPurchased(purchasedResponse || []);
        setEmiProperties(emiResponse || []);
        setPendingApprovals(pendingResponse || []);

        if (
          listingResult.status === "rejected" ||
          trendingResult.status === "rejected" ||
          purchasedResult.status === "rejected" ||
          emiResult.status === "rejected"
        ) {
          setError("Some dashboard data could not be loaded. Please refresh.");
        }
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  useEffect(() => {
    function syncSavedHomes() {
      setSavedHomes(getSavedHomes(user?.id));
    }

    syncSavedHomes();
    return subscribeSavedHomes(syncSavedHomes);
  }, [user?.id]);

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

  const analytics = useMemo(() => {
    const totalListings = properties.length;
    const avgPrice = totalListings > 0 ? Math.round(properties.reduce((sum, item) => sum + Number(item.price || 0), 0) / totalListings) : 0;
    const boughtHomes = purchased.filter((p) => p.status === "sold").length;
    const pendingHomes = purchased.filter((p) => p.status === "pending_seller_approval").length;
    const cityMap = [...properties, ...trending].reduce((acc, item) => {
      if (item.city) {
        acc[item.city] = (acc[item.city] || 0) + 1;
      }
      return acc;
    }, {});
    const hottestCity = Object.entries(cityMap).sort((a, b) => b[1] - a[1])[0]?.[0] || "No active city";
    const approvedEmi = emiProperties.filter((item) => item.status === "approved").length;
    const pendingEmi = emiProperties.length - approvedEmi;

    const portfolioValue = purchased.filter((p) => p.status === "sold").reduce((sum, p) => sum + Number(p.price || 0), 0);

    return {
      totalListings,
      avgPrice,
      portfolioValue,
      boughtHomes,
      pendingHomes,
      emiProperties: emiProperties.length,
      approvedEmi,
      pendingEmi,
      hottestCity,
      savedHomes: savedHomes.length,
      visitPlans: visitPlans.filter((item) => item.status === "planned").length,
      compareHomes: compareHomes.length
    };
  }, [compareHomes, emiProperties, properties, purchased, savedHomes, trending, visitPlans]);

  const spotlightProperty = trending[0] || purchased[0] || properties[0];

  function openProperty(property) {
    navigate(getPropertyRoute(property, user?.id));
  }

  function onSearchSubmit(event) {
    event.preventDefault();
    const city = location.trim();
    navigate(city ? `/app/search?city=${encodeURIComponent(city)}` : "/app/search");
  }

  return (
    <section className="relative space-y-4 pb-1">

      {pendingApprovals.length > 0 && (
        <div className="reveal-up rounded-[22px] border-2 border-amber-300 bg-gradient-to-r from-amber-50 via-white to-orange-50 p-4 shadow-[0_12px_28px_rgba(180,100,0,0.10)] sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-amber-700">⚠ Action required — Seller approval needed</p>
              <h2 className="mt-1 text-lg font-semibold text-textMain">
                {pendingApprovals.length} propert{pendingApprovals.length > 1 ? "ies have" : "y has"} a buyer waiting for your confirmation
              </h2>
              <p className="mt-1 text-sm text-textDim">A buyer has submitted payment. Go to the property page to approve or reject the sale.</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {pendingApprovals.map((property) => (
              <button
                key={property.id}
                type="button"
                onClick={() => navigate(`/app/property/${property.id}`)}
                className="rounded-full border border-amber-300 bg-white px-4 py-2 text-sm font-semibold text-amber-800 transition hover:bg-amber-100"
              >
                Review: {property.title}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.18fr_0.82fr]">
        <article className="hero-surface reveal-up p-5 text-white sm:p-6">
          <div className="pointer-events-none absolute inset-0 opacity-20" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px)", backgroundSize: "28px 28px" }} />
          <div className="pointer-events-none absolute -right-16 top-[-30px] h-56 w-56 rounded-full bg-white/12" />
          <div className="pointer-events-none absolute bottom-[-60px] left-[-30px] h-52 w-52 rounded-full bg-[#84d6ff]/14" />

          <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <p className="eyebrow-text-light">Property overview</p>
              <h1 className="hero-title mt-3 max-w-3xl text-white">
                See the market clearly and move faster on the right home
              </h1>
              <p className="body-copy-light mt-3 max-w-xl">
                Track trending homes, saved properties, owned homes, and EMI reservations from one cleaner dashboard.
              </p>
            </div>

            <div className="rounded-[22px] border border-white/16 bg-white/10 px-4 py-3 backdrop-blur-xl">
              <p className="eyebrow-text-light text-blue-50/72">Current buyer</p>
              <p className="mt-2 text-xl font-semibold text-white">{user?.name || "User"}</p>
              {user?.address && <p className="mt-1 text-sm text-blue-50/72">{user.address}</p>}
            </div>
          </div>

          <form className="relative z-10 mt-4 grid gap-3 md:grid-cols-[1fr_auto_auto]" onSubmit={onSearchSubmit}>
            <input
              className="w-full rounded-[18px] border border-white/16 bg-white/96 px-4 py-3 text-[#123967] outline-none placeholder:text-[#6d7f9f] focus:border-white focus:ring-4 focus:ring-white/16"
              placeholder="Search city, locality, or corridor"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
            />
            <button type="submit" className="rounded-[18px] bg-[#ffb648] px-5 py-3 text-sm font-semibold text-[#16325d] transition hover:bg-[#f4aa36]">
              Search homes
            </button>
            <button type="button" onClick={() => navigate("/app/add-property")} className="rounded-[18px] border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/16">
              List property
            </button>
          </form>

          <div className="relative z-10 mt-3 flex flex-wrap gap-2">
            {cityShortcuts.map((city, index) => (
              <button
                key={city}
                type="button"
                onClick={() => navigate(`/app/search?city=${encodeURIComponent(city)}`)}
                className="reveal-up rounded-full border border-white/18 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/16"
                style={{ animationDelay: `${120 + index * 50}ms` }}
              >
                {city}
              </button>
            ))}
          </div>

          <div className="relative z-10 mt-4 grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <DashboardMetric label="Active listings" value={analytics.totalListings} detail="Current live homes" dark delay={0} />
            <DashboardMetric label="Average ticket" value={formatCompactCurrency(analytics.avgPrice)} detail="Average asking price" dark delay={80} />
            <DashboardMetric label="Bought homes" value={analytics.boughtHomes + analytics.pendingHomes} detail={analytics.pendingHomes ? `${analytics.boughtHomes} owned · ${analytics.pendingHomes} pending` : analytics.portfolioValue ? formatCompactCurrency(analytics.portfolioValue) : "No bought homes yet"} dark delay={160} />
            <DashboardMetric label="EMI pipeline" value={analytics.emiProperties} detail={`${analytics.approvedEmi} approved | ${analytics.pendingEmi} pending`} dark delay={240} />
            <DashboardMetric label="Shortlist" value={analytics.savedHomes} detail="Saved decision-ready homes" dark delay={320} />
            <DashboardMetric label="Visit plans" value={analytics.visitPlans} detail={`${analytics.compareHomes} homes in compare tray`} dark delay={400} />
          </div>
        </article>

        <article className="reveal-up panel overflow-hidden p-4 sm:p-5" style={{ animationDelay: "120ms" }}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="eyebrow-text">Homes in focus</p>
              <h2 className="card-title mt-2">Featured properties</h2>
            </div>
            <button type="button" onClick={() => navigate("/app/search")} className="btn-secondary px-4 py-2">
              View all
            </button>
          </div>

          {trending.slice(0, 3).length ? (
            <div className="mt-5 space-y-3">
              {trending.slice(0, 3).map((property) => (
                <button
                  key={property.id}
                  type="button"
                  onClick={() => openProperty(property)}
                  className="group grid w-full grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-[20px] border border-[#dce8fb] bg-white px-3 py-3 text-left shadow-[0_10px_22px_rgba(14,39,80,0.05)] transition hover:-translate-y-0.5 hover:border-[#94beff]"
                >
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[14px] bg-gradient-to-br from-[#d8e8ff] via-[#eff6ff] to-[#ddf4f0]">
                    {getPrimaryImage(property) ? (
                      <img src={resolveAssetUrl(getPrimaryImage(property), publicBaseUrl)} alt={property.title} className="h-full w-full object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <p className="line-clamp-1 text-sm font-semibold text-textMain">{property.title}</p>
                    <p className="mt-1 text-xs text-textDim">{property.area_name}, {property.city}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] text-textDim">
                      <span className="rounded-full bg-[#eef5ff] px-2 py-0.5 font-semibold">{property.bhk} BHK</span>
                      <span className="rounded-full bg-[#eef5ff] px-2 py-0.5 font-semibold">{formatCurrency(property.price)}</span>
                      <span className="rounded-full bg-[#eef5ff] px-2 py-0.5">{property.view_count || 0} views</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-5">
              <EmptyState title="No featured homes yet" description="Featured properties will appear here once listings are available." />
            </div>
          )}
        </article>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <article className="reveal-up panel p-4 sm:p-5" style={{ animationDelay: "180ms" }}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="eyebrow-text">Live market pulse</p>
              <h2 className="card-title mt-2">Trending properties</h2>
            </div>
            <button type="button" onClick={() => navigate("/app/search")} className="btn-secondary px-4 py-2">
              Browse all
            </button>
          </div>

          {trending.length ? (
            <div className="mt-5 space-y-3">
              {trending.map((property, index) => (
                <MarketSignalRow key={property.id} property={property} index={index} onOpen={openProperty} />
              ))}
            </div>
          ) : (
            <div className="mt-5">
              <EmptyState title="No trending homes yet" description="Current market activity will appear here." />
            </div>
          )}
        </article>

        <article className="reveal-up panel p-4 sm:p-5" style={{ animationDelay: "220ms" }}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="eyebrow-text">Bought portfolio</p>
              <h2 className="card-title mt-2">Homes you now own</h2>
            </div>
            <button type="button" onClick={() => navigate("/app/profile")} className="btn-secondary px-4 py-2">
              Open profile
            </button>
          </div>

          {purchased.length ? (
            <div className="mt-5 space-y-3">
              {purchased.slice(0, 4).map((property, index) => (
                <PortfolioHomeRow
                  key={property.id}
                  property={property}
                  index={index}
                  tag={property.status === "pending_seller_approval" ? "⏳ Pending" : "\u{1F3E1} Owned"}
                  meta={property.status === "pending_seller_approval" ? "Waiting for seller confirmation" : `Purchased ${formatShortDate(property.purchased_at || property.created_at)}`}
                  onOpen={openProperty}
                />
              ))}
            </div>
          ) : (
            <div className="mt-5">
              <EmptyState title="No bought homes yet" description="Card and cash purchases will appear here after completion." />
            </div>
          )}
        </article>

        <article className="reveal-up panel p-4 sm:p-5" style={{ animationDelay: "260ms" }}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="eyebrow-text">EMI workspace</p>
              <h2 className="card-title mt-2">My EMI properties</h2>
            </div>
            <button type="button" onClick={() => navigate("/app/profile")} className="btn-secondary px-4 py-2">
              Open profile
            </button>
          </div>

          {emiProperties.length ? (
            <div className="mt-5 space-y-3">
              {emiProperties.slice(0, 4).map((application, index) => (
                <EmiApplicationRow
                  key={application.id}
                  application={application}
                  index={index}
                  onOpen={openProperty}
                />
              ))}
            </div>
          ) : (
            <div className="mt-5">
              <EmptyState title="No EMI properties yet" description="Approved and under-review EMI applications will appear here." />
            </div>
          )}
        </article>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <article className="reveal-up panel p-4 sm:p-5" style={{ animationDelay: "290ms" }}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="eyebrow-text">Saved shortlist</p>
              <h2 className="card-title mt-2">Homes you have saved</h2>
            </div>
            <button type="button" onClick={() => navigate("/app/search")} className="btn-secondary px-4 py-2">
              Add more
            </button>
          </div>

          {savedHomes.length ? (
            <div className="mt-5 space-y-3">
              {savedHomes.slice(0, 4).map((property, index) => (
                <PortfolioHomeRow
                  key={property.id}
                  property={property}
                  index={index}
                  tag="Saved"
                  meta="Saved for later comparison"
                  onOpen={openProperty}
                />
              ))}
            </div>
          ) : (
            <div className="mt-5">
              <EmptyState title="No saved homes yet" description="Use the save action on listings to build your shortlist here." />
            </div>
          )}
        </article>

        <article className="reveal-up panel p-4 sm:p-5" style={{ animationDelay: "320ms" }}>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="eyebrow-text">Visit planner</p>
              <h2 className="card-title mt-2">Upcoming visits</h2>
            </div>
            <button type="button" onClick={() => navigate("/app/profile")} className="btn-secondary px-4 py-2">
              Open profile
            </button>
          </div>

          {visitPlans.length ? (
            <div className="mt-5 space-y-3">
              {visitPlans.slice(0, 4).map((plan) => (
                <button
                  key={plan.propertyId}
                  type="button"
                  onClick={() => navigate(`/app/property/${plan.propertyId}`)}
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
                    <span className="rounded-full bg-[#eef5ff] px-2 py-1">{formatVisitDate(plan.visitAt)}</span>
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

      <ErrorText message={error} />

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <PropertyCardSkeleton key={index} />
          ))}
        </div>
      ) : (
        <article className="reveal-up panel p-4 sm:p-5" style={{ animationDelay: "300ms" }}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow-text">Fresh supply</p>
              <h2 className="card-title mt-2">Newest available homes</h2>
              <p className="body-copy mt-1">A compact view of the latest homes added to the marketplace.</p>
            </div>
            <button className="btn-secondary px-4 py-2" onClick={() => navigate("/app/search")}>
              Open market
            </button>
          </div>

          {properties.length ? (
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {properties.slice(0, 6).map((property, index) => (
                <DashboardListingCard key={property.id} property={property} index={index} onOpen={openProperty} />
              ))}
            </div>
          ) : (
            <div className="mt-5">
              <EmptyState title="No listings yet" description="Add a property to start building your marketplace." />
            </div>
          )}
        </article>
      )}
    </section>
  );
}

export default DashboardPage;
