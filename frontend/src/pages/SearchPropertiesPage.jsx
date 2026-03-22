import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import EmptyState from "../components/EmptyState";
import ErrorText from "../components/ErrorText";
import Pagination from "../components/Pagination";
import PropertyCard from "../components/PropertyCard";
import PropertyCardSkeleton from "../components/PropertyCardSkeleton";
import { useAuth } from "../context/AuthContext";
import { formatCompactCurrency, formatCurrency } from "../utils/formatters";
import { getLifestyleTags, searchProperties } from "../services/propertyService";
import { sanitizeNumericInput, sanitizeTextInput } from "../utils/sanitizeInput";

const DEFAULT_MAX_PRICE = 30000000;

const DEFAULT_FILTERS = {
  city: "",
  bhk: "",
  bathrooms: "",
  lifestyle_tag: "",
  min_price: "",
  max_price: DEFAULT_MAX_PRICE
};

const popularCities = ["Visakhapatnam", "Vijayawada", "Tirupati", "Guntur", "Hyderabad", "Bengaluru", "Chennai", "Mumbai"];
const defaultLifestyleTags = ["metro", "gated", "family", "lake-view", "it-corridor", "premium"];

const sortOptions = [
  { value: "newest", label: "Newest" },
  { value: "price_low_high", label: "Price: Low to High" },
  { value: "price_high_low", label: "Price: High to Low" },
  { value: "most_viewed", label: "Most Viewed" }
];

function buildSearchParams(filters, sortBy, page) {
  let minPrice = filters.min_price === "" ? null : Number(filters.min_price);
  let maxPrice = filters.max_price === "" ? null : Number(filters.max_price);

  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }

  return {
    ...(filters.city.trim() ? { city: filters.city.trim() } : {}),
    ...(filters.bhk !== "" ? { bhk: Number(filters.bhk) } : {}),
    ...(filters.bathrooms !== "" ? { bathrooms: Number(filters.bathrooms) } : {}),
    ...(filters.lifestyle_tag ? { lifestyle_tag: filters.lifestyle_tag } : {}),
    ...(minPrice !== null ? { min_price: minPrice } : {}),
    ...(maxPrice !== null ? { max_price: maxPrice } : {}),
    sort_by: sortBy,
    page,
    limit: 9
  };
}

function SearchPropertiesPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [filters, setFilters] = useState(() => ({
    ...DEFAULT_FILTERS,
    city: (searchParams.get("city") || "").trim()
  }));
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);
  const [listResponse, setListResponse] = useState({ items: [], total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lifestyleOptions, setLifestyleOptions] = useState(defaultLifestyleTags);

  const paramsForApi = useMemo(() => {
    return buildSearchParams(filters, sortBy, page);
  }, [filters, page, sortBy]);

  const activeFilters = useMemo(() => {
    const pills = [];

    if (filters.city.trim()) pills.push({ key: "city", label: `City: ${filters.city.trim()}` });
    if (filters.bhk !== "") pills.push({ key: "bhk", label: `${filters.bhk} BHK` });
    if (filters.bathrooms !== "") pills.push({ key: "bathrooms", label: `${filters.bathrooms} Bathrooms` });
    if (filters.lifestyle_tag) pills.push({ key: "lifestyle_tag", label: `Tag: ${filters.lifestyle_tag}` });

    if (filters.min_price !== "" && Number(filters.min_price) > 0) {
      pills.push({ key: "min_price", label: `Min: ${formatCurrency(filters.min_price)}` });
    }

    if (Number(filters.max_price) !== DEFAULT_MAX_PRICE) {
      pills.push({ key: "max_price", label: `Max: ${formatCurrency(filters.max_price)}` });
    }

    if (sortBy !== "newest") {
      const sortLabel = sortOptions.find((item) => item.value === sortBy)?.label || "Custom";
      pills.push({ key: "sort_by", label: `Sort: ${sortLabel}` });
    }

    return pills;
  }, [filters.bathrooms, filters.bhk, filters.city, filters.lifestyle_tag, filters.max_price, filters.min_price, sortBy]);

  const lifestyleTags = useMemo(() => {
    if (!filters.lifestyle_tag || lifestyleOptions.includes(filters.lifestyle_tag)) {
      return lifestyleOptions;
    }
    return [filters.lifestyle_tag, ...lifestyleOptions];
  }, [filters.lifestyle_tag, lifestyleOptions]);

  async function refreshLifestyleOptions() {
    try {
      const tags = await getLifestyleTags();
      if (Array.isArray(tags) && tags.length > 0) {
        setLifestyleOptions(tags);
        return;
      }
      setLifestyleOptions(defaultLifestyleTags);
    } catch {
      setLifestyleOptions(defaultLifestyleTags);
    }
  }

  useEffect(() => {
    async function fetchProperties() {
      setError("");
      setLoading(true);
      try {
        const data = await searchProperties(paramsForApi);
        setListResponse(data);
      } catch (apiError) {
        setError(apiError?.response?.data?.detail || "Unable to fetch properties.");
      } finally {
        setLoading(false);
      }
    }
    fetchProperties();
  }, [paramsForApi]);

  useEffect(() => {
    const cityFromQuery = (searchParams.get("city") || "").trim();
    setFilters((prev) => (prev.city === cityFromQuery ? prev : { ...prev, city: cityFromQuery }));
  }, [searchParams]);

  useEffect(() => {
    refreshLifestyleOptions();
  }, []);

  function updateFilter(event) {
    const { name, value } = event.target;

    setPage(1);
    setFilters((prev) => {
      if (name === "bhk" || name === "bathrooms") {
        if (value === "") return { ...prev, [name]: "" };

        const parsed = Number(value);
        if (!Number.isFinite(parsed)) return prev;
        return { ...prev, [name]: Math.min(15, Math.max(1, parsed)) };
      }

      if (name === "min_price" || name === "max_price") {
        if (value === "") {
          if (name === "max_price") return { ...prev, max_price: DEFAULT_MAX_PRICE };
          return { ...prev, min_price: "" };
        }

        const parsed = Number(value);
        if (!Number.isFinite(parsed)) return prev;
        return { ...prev, [name]: Math.max(0, parsed) };
      }

      return { ...prev, [name]: value };
    });
  }

  function updateSafeFilter(event) {
    const { name, value } = event.target;

    if (name === "city") {
      setPage(1);
      setFilters((prev) => ({ ...prev, city: sanitizeTextInput(value, 80) }));
      return;
    }

    if (name === "min_price" || name === "max_price") {
      event.target.value = sanitizeNumericInput(value, 10);
    }

    updateFilter(event);
  }

  function applyCity(city) {
    setPage(1);
    setFilters((prev) => ({ ...prev, city }));
    syncCityToQuery(city);
  }

  function syncCityToQuery(cityInput) {
    const city = cityInput.trim();
    if (city) {
      setSearchParams({ city });
      return;
    }
    setSearchParams({});
  }

  function clearSingleFilter(key) {
    setPage(1);

    if (key === "sort_by") {
      setSortBy("newest");
      return;
    }

    if (key === "city") {
      setSearchParams({});
    }

    setFilters((prev) => ({ ...prev, [key]: DEFAULT_FILTERS[key] }));
  }

  function clearFilters() {
    setFilters({ ...DEFAULT_FILTERS });
    setSortBy("newest");
    setPage(1);
    setSearchParams({});
  }

  function applyFiltersNow() {
    setPage(1);
    syncCityToQuery(filters.city);
  }



  function startPurchaseFlow(property) {
    if (!property?.id) return;
    navigate(`/app/property/${property.id}/buy`);
  }

  return (
    <section className="relative space-y-4 pb-1">
      <div className="pointer-events-none absolute -left-16 top-14 h-56 w-56 rounded-full bg-[#0f6ef6]/12 blur-3xl" />
      <div className="pointer-events-none absolute -right-14 top-24 h-64 w-64 rounded-full bg-[#12a5a7]/16 blur-3xl" />

      <header className="hero-surface reveal-up p-4 sm:p-5">
        <div className="pointer-events-none absolute -right-28 -top-28 h-64 w-64 rounded-full bg-white/18 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 bottom-0 h-52 w-52 rounded-full bg-[#d0f2ff]/26 blur-3xl" />

        <div className="relative">
          <p className="eyebrow-text-light">Search marketplace</p>
          <h1 className="hero-title mt-2 max-w-4xl text-white">Discover homes with sharper filters and faster comparisons</h1>
          <p className="body-copy-light mt-2 max-w-3xl">
            Narrow the market by city, budget, lifestyle, and layout so the strongest options appear faster.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="hero-glass-card p-3">
              <p className="eyebrow-text-light">Total Results</p>
              <p className="metric-value text-white">{listResponse.total}</p>
            </div>
            <div className="hero-glass-card p-3">
              <p className="eyebrow-text-light">Current Page</p>
              <p className="metric-value text-white">
                {page} / {listResponse.total_pages || 1}
              </p>
            </div>
            <div className="hero-glass-card p-3">
              <p className="eyebrow-text-light">Budget Cap</p>
              <p className="metric-value text-white">{formatCompactCurrency(filters.max_price)}</p>
            </div>
            <div className="hero-glass-card p-3">
              <p className="eyebrow-text-light">Active Filters</p>
              <p className="metric-value text-white">{activeFilters.length}</p>
            </div>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[320px_1fr]">
        <aside className="reveal-up h-fit self-start rounded-[24px] border border-[#d5e6ff] bg-gradient-to-b from-white via-[#f9fcff] to-[#edf5ff] p-4 shadow-[0_14px_32px_rgba(15,45,94,0.12)] xl:sticky xl:top-28">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="section-title text-xl">Filters</h2>
              <p className="section-subtitle">Precisely narrow the property pipeline.</p>
            </div>
            <button className="btn-ghost border border-slate-200 bg-white/80" type="button" onClick={clearFilters}>
              Reset
            </button>
          </div>

          <div className="mt-4 rounded-[18px] border border-[#d8e7ff] bg-gradient-to-r from-[#f8fbff] to-[#eef6ff] p-3">
            <p className="eyebrow-text mb-2">Popular Cities</p>
            <div className="flex flex-wrap gap-2">
              {popularCities.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => applyCity(city)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    filters.city === city
                      ? "border-[#1d73f6] bg-[#e9f2ff] text-[#1d73f6] shadow-soft"
                      : "border-slate-300 bg-white/90 text-textDim hover:border-accent hover:bg-[#f2f8ff]"
                  }`}
                >
                  {city}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="label">City</label>
              <input
                className="input"
                name="city"
                placeholder="Search city"
                value={filters.city}
                onChange={updateSafeFilter}
                onBlur={(event) => syncCityToQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    applyFiltersNow();
                  }
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">BHK</label>
                <input className="input" name="bhk" placeholder="e.g. 2" type="number" min="1" max="15" value={filters.bhk} onChange={updateSafeFilter} />
              </div>
              <div>
                <label className="label">Bathrooms</label>
                <input
                  className="input"
                  name="bathrooms"
                  placeholder="e.g. 2"
                  type="number"
                  min="1"
                  max="15"
                  value={filters.bathrooms}
                  onChange={updateSafeFilter}
                />
              </div>
            </div>

            <div>
              <label className="label">Lifestyle Tag</label>
              <select className="input" name="lifestyle_tag" value={filters.lifestyle_tag} onChange={updateFilter} onFocus={refreshLifestyleOptions}>
                <option value="">Any</option>
                {lifestyleTags.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-[18px] border border-[#cde1ff] bg-gradient-to-br from-[#f8fbff] to-[#e9f3ff] p-3">
              <div className="mb-2 flex items-center justify-between text-sm text-textDim">
                <span>Price Range</span>
                <span className="font-semibold text-textMain">
                  {filters.min_price !== "" ? formatCurrency(filters.min_price) : "Any"} to {formatCurrency(filters.max_price)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  className="input"
                  type="number"
                  name="min_price"
                  min="0"
                  step="50000"
                  placeholder="Min"
                  value={filters.min_price}
                  onChange={updateSafeFilter}
                />
                <input
                  className="input"
                  type="number"
                  name="max_price"
                  min="0"
                  step="50000"
                  placeholder="Max"
                  value={filters.max_price}
                  onChange={updateSafeFilter}
                />
              </div>

              <input
                type="range"
                name="max_price"
                min="1000000"
                max="50000000"
                step="100000"
                value={filters.max_price}
                onChange={updateFilter}
                className="mt-3 w-full accent-accent"
              />
            </div>

            <button type="button" onClick={applyFiltersNow} className="btn-primary w-full">
              Search now
            </button>
          </div>
        </aside>

        <main className="space-y-4">
          <section className="rounded-[24px] border border-[#d8e6ff] bg-gradient-to-r from-white via-[#f7fbff] to-[#ecf8ff] p-4 shadow-[0_14px_32px_rgba(15,45,94,0.10)] sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="section-title text-2xl">Properties</h2>
                <p className="section-subtitle">
                  {listResponse.total} results found | Page {page} of {listResponse.total_pages || 1}
                </p>
              </div>
              <div className="w-full sm:w-[260px]">
                <label className="label">Sort By</label>
                <select
                  className="input"
                  value={sortBy}
                  onChange={(event) => {
                    setSortBy(event.target.value);
                    setPage(1);
                  }}
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {activeFilters.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {activeFilters.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => clearSingleFilter(item.key)}
                    className="rounded-full border border-[#c8dbff] bg-[#f5f9ff] px-3 py-1.5 text-xs font-semibold text-[#29507d] transition hover:border-accent hover:bg-white hover:text-accent"
                  >
                    {item.label} x
                  </button>
                ))}
              </div>
            ) : null}

            <ErrorText message={error} />
          </section>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <PropertyCardSkeleton key={index} />
              ))}
            </div>
          ) : listResponse.items.length === 0 ? (
            <EmptyState title="No matching properties" description="Adjust filters to broaden your results." />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {listResponse.items.map((property) => (
                  <PropertyCard
                    key={property.id}
                    property={property}
                    userId={user?.id}
                    compact
                    onBuy={startPurchaseFlow}
                    disableBuy={String(property.current_owner_id) === String(user?.id)}
                    buyDisabledLabel="Your Listing"
                    onViewDetails={(id) => navigate(`/app/property/${id}`)}
                  />
                ))}
              </div>
              <Pagination page={page} totalPages={listResponse.total_pages || 1} onPageChange={setPage} />
            </>
          )}
        </main>
      </div>

    </section>
  );
}

export default SearchPropertiesPage;
