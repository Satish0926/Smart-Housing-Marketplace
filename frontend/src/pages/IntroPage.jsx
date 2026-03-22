import { Link } from "react-router-dom";
import AppLoader from "../components/AppLoader";
import { useAuth } from "../context/AuthContext";
import { brand } from "../utils/branding";

const features = [
  {
    icon: "🔍",
    title: "Smart Property Search",
    text: "Filter by city, BHK, price range, bathrooms, and lifestyle tags. Sort by newest, price, or most viewed to find exactly what you need."
  },
  {
    icon: "🏠",
    title: "List Your Property",
    text: "Sellers can add properties with full details — photos, area, specs, and amenity tags — all from a single clean form."
  },
  {
    icon: "💳",
    title: "Multiple Payment Modes",
    text: "Buy instantly with card, schedule a cash visit, or apply for EMI financing. The full purchase flow is handled end to end."
  },
  {
    icon: "📄",
    title: "Auto-Generated Agreements",
    text: "Every purchase generates a PDF sale agreement with buyer, seller, property, and resale lock-in details automatically."
  },
  {
    icon: "📊",
    title: "AI Property Signals",
    text: "Each listing gets an AI-scored signal — Strong Buy to Avoid — based on price per sqft, demand, layout, and amenities."
  },
  {
    icon: "🔒",
    title: "Secure & User-Scoped",
    text: "JWT auth with refresh token rotation. Saved homes, compare lists, visit plans, and notes are all isolated per user account."
  }
];

const steps = [
  {
    title: "Search & Discover",
    text: "Browse verified listings across 16 Indian states. Use filters for BHK, price, city, and lifestyle tags like gym, parking, or gated community. Compare up to 3 properties side by side.",
    image: "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1400&q=80"
  },
  {
    title: "Analyse Before You Buy",
    text: "View detailed property pages with full gallery, price per sqft breakdown, AI buy signal, space-per-bedroom ratio, and buyer demand score. Save properties and add personal notes.",
    image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1400&q=80"
  },
  {
    title: "Purchase & Own",
    text: "Complete the purchase with card, cash visit, or EMI. Get an instant PDF agreement. Track your owned properties, view resale eligibility, and relist when the lock-in period ends.",
    image: "https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=1400&q=80"
  }
];

const stats = [
  { value: "16", label: "Indian States", detail: "Andhra Pradesh to West Bengal" },
  { value: "3", label: "Payment Modes", detail: "Card, Cash visit, EMI financing" },
  { value: "5", label: "AI Signal Tiers", detail: "Strong Buy → Avoid for now" }
];

function IntroPage() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <AppLoader title="Loading Nestora" description="Preparing your property marketplace experience." />;
  }

  return (
    <div className="min-h-screen bg-slateBg text-textMain">
      {/* ── Navbar ── */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex w-full max-w-[1320px] items-center justify-between px-4 py-3 sm:px-7">
          <div className="flex items-center gap-3">
            <div
              className="grid h-11 w-11 place-items-center rounded-[18px] text-sm font-semibold text-white shadow-[0_14px_26px_rgba(23,105,255,0.18)]"
              style={{ backgroundImage: "linear-gradient(135deg, #1769ff 0%, #13a3b3 100%)" }}
            >
              {brand.initials}
            </div>
            <div>
              <p className="eyebrow-text">{brand.eyebrow}</p>
              <h1 className="font-display text-[1.45rem] font-semibold tracking-[-0.05em] text-textMain">{brand.name}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <Link className="btn-primary px-4 py-2.5" to="/app">Open Dashboard</Link>
            ) : (
              <>
                <Link className="btn-secondary px-4 py-2.5" to="/login">Login</Link>
                <Link className="btn-primary px-4 py-2.5" to="/register">Get Started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1320px] px-4 pb-16 pt-5 sm:px-7">

        {/* ── Hero ── */}
        <section className="hero-surface reveal-up p-5 text-white sm:p-6 lg:p-8">
          <div className="pointer-events-none absolute -right-20 top-[-36px] h-64 w-64 rounded-full bg-white/12" />
          <div className="pointer-events-none absolute bottom-[-60px] left-[-20px] h-56 w-56 rounded-full bg-[#9deaff]/14" />
          <div className="relative z-10 grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
            <div className="max-w-2xl">
              <p className="link-chip border-white/16 bg-white/10 text-white">
                <span className="h-2.5 w-2.5 rounded-full bg-[#6ef2ff]" />
                {brand.tagline}
              </p>
              <h2 className="hero-title mt-5 max-w-3xl text-white">
                Find, compare, and own your next home — all in one place
              </h2>
              <p className="body-copy-light mt-4 max-w-xl sm:text-base">
                Nestora is a full-stack smart housing marketplace built for the modern property buyer. Search verified listings, get AI-powered buy signals, apply for EMI, and receive your sale agreement instantly after purchase.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                {isAuthenticated ? (
                  <Link className="btn-primary px-6 py-3" to="/app">Open Dashboard</Link>
                ) : (
                  <>
                    <Link className="btn-primary px-6 py-3" to="/register">Create Free Account</Link>
                    <Link className="btn-secondary border-white/30 bg-white/10 px-6 py-3 text-white hover:bg-white/18" to="/login">Sign In</Link>
                  </>
                )}
                <Link className="btn-secondary border-white/20 bg-white/10 px-6 py-3 text-white hover:bg-white/18" to={isAuthenticated ? "/app/search" : "/login"}>
                  Browse Properties
                </Link>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              {stats.map((stat, i) => (
                <article key={stat.label} className="hero-glass-card reveal-up p-4" style={{ animationDelay: `${i * 90}ms` }}>
                  <p className="eyebrow-text-light">{stat.label}</p>
                  <p className="stat-value text-white">{stat.value}</p>
                  <p className="body-copy-light mt-2">{stat.detail}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ── What is Nestora ── */}
        <section className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <article className="panel-soft reveal-up overflow-hidden">
            <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
              <div>
                <p className="eyebrow-text">About Nestora</p>
                <h3 className="page-title mt-3">A complete property marketplace, built from scratch</h3>
                <p className="body-copy mt-3">
                  Nestora is a full-stack housing marketplace developed as a college final-year project. It covers the entire property lifecycle — from listing and discovery to purchase, EMI financing, and post-sale ownership management — using React, FastAPI, and MongoDB.
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <span className="pill-button">React + Vite</span>
                  <span className="pill-button">FastAPI</span>
                  <span className="pill-button">MongoDB</span>
                  <span className="pill-button">JWT Auth</span>
                  <span className="pill-button">PDF Agreements</span>
                </div>
              </div>
              <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-soft">
                <img
                  src="https://images.unsplash.com/photo-1464146072230-91cabc968266?auto=format&fit=crop&w=1200&q=80"
                  alt="Modern apartment building"
                  className="h-72 w-full object-cover"
                />
              </div>
            </div>
          </article>

          <article className="panel reveal-up p-5 sm:p-6">
            <p className="eyebrow-text">Key Highlights</p>
            <div className="mt-4 space-y-3">
              <div className="info-tile">
                <p className="text-sm font-semibold text-textMain">User-scoped data isolation</p>
                <p className="mt-1 text-sm text-textDim">Saved homes, compare lists, visit plans, and notes are stored per user — switching accounts never leaks data.</p>
              </div>
              <div className="info-tile">
                <p className="text-sm font-semibold text-textMain">AI buy signal engine</p>
                <p className="mt-1 text-sm text-textDim">Every property is scored from 10–96 based on price per sqft, demand, layout efficiency, and amenity richness.</p>
              </div>
              <div className="info-tile">
                <p className="text-sm font-semibold text-textMain">Instant PDF sale agreement</p>
                <p className="mt-1 text-sm text-textDim">Purchase triggers automatic agreement generation with buyer, seller, price, and 6-month resale lock-in details.</p>
              </div>
              <div className="info-tile">
                <p className="text-sm font-semibold text-textMain">EMI with approval logic</p>
                <p className="mt-1 text-sm text-textDim">EMI applications are auto-approved or set to pending based on income-to-EMI ratio, and reserve the property on approval.</p>
              </div>
            </div>
          </article>
        </section>

        {/* ── Features Grid ── */}
        <section className="mt-6">
          <div className="mb-5">
            <p className="eyebrow-text">Platform Features</p>
            <h3 className="page-title mt-2">Everything a housing marketplace needs</h3>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => (
              <article key={f.title} className="panel reveal-up p-5" style={{ animationDelay: `${i * 60}ms` }}>
                <div className="mb-3 text-3xl">{f.icon}</div>
                <h4 className="card-title">{f.title}</h4>
                <p className="mt-2 text-sm leading-relaxed text-textDim">{f.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* ── How It Works ── */}
        <section className="mt-8">
          <div className="mb-5">
            <p className="eyebrow-text">How It Works</p>
            <h3 className="page-title mt-2">From search to ownership in three steps</h3>
          </div>
          <div className="space-y-5">
            {steps.map((step, i) => (
              <article key={step.title} className="panel reveal-up overflow-hidden" style={{ animationDelay: `${i * 110}ms` }}>
                <div className={`grid grid-cols-1 md:grid-cols-[1.1fr_0.9fr] ${i % 2 !== 0 ? "md:[direction:rtl]" : ""}`}>
                  <div className={`relative h-72 md:h-[360px] ${i % 2 !== 0 ? "[direction:ltr]" : ""}`}>
                    <img src={step.image} alt={step.title} className="h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f315f]/55 to-transparent" />
                    <span className="absolute left-4 top-4 rounded-full bg-white/92 px-3 py-1 text-xs font-bold text-textMain shadow-soft">
                      Step {i + 1}
                    </span>
                  </div>
                  <div className={`flex items-center p-6 sm:p-8 ${i % 2 !== 0 ? "[direction:ltr]" : ""}`}>
                    <div>
                      <h4 className="card-title">{step.title}</h4>
                      <p className="mt-3 text-sm leading-relaxed text-textDim">{step.text}</p>
                      <div className="mt-6">
                        <Link className="btn-primary px-5 py-2.5" to={isAuthenticated ? "/app/search" : "/register"}>
                          {i === 0 ? "Start Searching" : i === 1 ? "View Listings" : "Get Started"}
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ── CTA ── */}
        <section className="mt-8">
          <div className="hero-surface reveal-up p-7 text-center text-white sm:p-10">
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
              <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10" />
              <div className="absolute -bottom-16 -left-16 h-64 w-64 rounded-full bg-[#9deaff]/12" />
            </div>
            <div className="relative z-10 mx-auto max-w-xl">
              <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">Ready to find your next home?</h3>
              <p className="body-copy-light mt-3">
                Create a free account to search properties, save favourites, compare listings, and complete your purchase — all in one place.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {isAuthenticated ? (
                  <Link className="btn-primary px-7 py-3" to="/app">Go to Dashboard</Link>
                ) : (
                  <>
                    <Link className="btn-primary px-7 py-3" to="/register">Create Free Account</Link>
                    <Link className="btn-secondary border-white/30 bg-white/10 px-7 py-3 text-white hover:bg-white/18" to="/login">Sign In</Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="mx-auto flex w-full max-w-[1320px] flex-col items-center gap-2 px-4 text-center sm:flex-row sm:justify-between sm:px-7">
          <div className="flex items-center gap-2">
            <div
              className="grid h-7 w-7 place-items-center rounded-lg text-xs font-bold text-white"
              style={{ backgroundImage: "linear-gradient(135deg, #1769ff 0%, #13a3b3 100%)" }}
            >
              {brand.initials}
            </div>
            <span className="text-sm font-semibold text-textMain">{brand.name}</span>
          </div>
          <p className="text-xs text-textDim">
            Built with React, FastAPI &amp; MongoDB · Final Year College Project
          </p>
        </div>
      </footer>
    </div>
  );
}

export default IntroPage;
