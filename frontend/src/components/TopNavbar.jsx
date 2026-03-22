import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Close, Home, Menu, PlusSquare, Search, Shield, UserCircle } from "./icons";
import { useAuth } from "../context/AuthContext";
import { brand } from "../utils/branding";

export function setNavbarPropertyName(name) {
  if (name) {
    sessionStorage.setItem("navbar_property_name", name);
  } else {
    sessionStorage.removeItem("navbar_property_name");
  }
  window.dispatchEvent(new Event("navbar_property_name_changed"));
}

const navItems = [
  { to: "/app", label: "Dashboard", icon: Home, end: true },
  { to: "/app/search", label: "Search", icon: Search },
  { to: "/app/add-property", label: "Add Property", icon: PlusSquare },
  { to: "/app/profile", label: "Profile", icon: UserCircle }
];

function TopNavbar() {
  const { user, logoutCurrentDevice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [compactMode, setCompactMode] = useState(localStorage.getItem("compact_mode") === "1");
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const shellRef = useRef(null);

  const initials = (user?.name || "User")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const items = useMemo(() => {
    if (user?.role === "admin") {
      return [...navItems, { to: "/app/admin", label: "Admin", icon: Shield }];
    }
    return navItems;
  }, [user?.role]);

  useEffect(() => {
    if (compactMode) {
      document.body.classList.add("compact-mode");
      localStorage.setItem("compact_mode", "1");
    } else {
      document.body.classList.remove("compact-mode");
      localStorage.setItem("compact_mode", "0");
    }
  }, [compactMode]);

  useEffect(() => {
    function handlePointerDown(event) {
      if (!shellRef.current?.contains(event.target)) {
        setMenuOpen(false);
        setProfileOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  async function handleLogout() {
    try {
      await logoutCurrentDevice();
    } finally {
      navigate("/login");
    }
  }

  return (
    <header className="reveal-up sticky top-0 z-40 mb-3 pt-1" ref={shellRef}>
      <div className="panel glass-bar rounded-[24px] px-3 py-2.5 sm:px-4">
        <div className="flex items-center justify-between gap-3">

          {/* Left: Logo */}
          <NavLink to="/app" end className="inline-flex shrink-0 items-center gap-2.5 rounded-[16px] border border-slate-200/90 bg-white/90 px-3 py-2 shadow-[0_8px_18px_rgba(12,30,63,0.06)]">
            <div className="grid h-8 w-8 place-items-center rounded-[10px] text-xs font-bold text-white" style={{ backgroundImage: "linear-gradient(135deg, #1769ff 0%, #13a3b3 100%)" }}>
              {brand.initials}
            </div>
            <span className="hidden font-display text-sm font-semibold tracking-[-0.04em] text-textMain sm:block">{brand.name}</span>
          </NavLink>

          {/* Center: Nav links */}
          <nav className="hidden items-center gap-1 lg:flex">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-[14px] border px-3 py-2 text-sm font-semibold transition ${
                    isActive
                      ? "border-[#9fd4ff] bg-[linear-gradient(135deg,rgba(23,105,255,0.08)_0%,rgba(19,163,179,0.10)_100%)] text-[#1453cf]"
                      : "border-transparent text-textDim hover:border-slate-200 hover:bg-white hover:text-textMain"
                  }`
                }
              >
                <item.icon />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          {/* Right: Profile + mobile menu */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="relative">
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-[16px] border border-slate-200 bg-white/92 px-2.5 py-2 shadow-[0_8px_18px_rgba(10,26,59,0.05)]"
                onClick={() => { setProfileOpen((prev) => !prev); setMenuOpen(false); }}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
              >
                <div className="grid h-8 w-8 place-items-center rounded-[10px] text-xs font-bold text-white" style={{ backgroundImage: "linear-gradient(135deg, #1769ff 0%, #13a3b3 100%)" }}>
                  {initials}
                </div>
                <div className="hidden text-left leading-tight sm:block">
                  <p className="max-w-[9rem] truncate text-sm font-semibold text-textMain">{user?.name || "User"}</p>
                  <p className="text-[10px] uppercase tracking-[0.12em] text-textDim">{user?.role || "user"}</p>
                </div>
                <span className={`text-textDim transition-transform duration-200 ${profileOpen ? "rotate-180" : ""}`}>
                  <ChevronDown />
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[17rem] rounded-[20px] border border-slate-200 bg-white p-3 shadow-[0_16px_40px_rgba(12,30,63,0.14)]">
                  <div className="rounded-[16px] bg-[linear-gradient(135deg,rgba(23,105,255,0.08)_0%,rgba(19,163,179,0.12)_100%)] p-3">
                    <p className="truncate text-base font-semibold text-textMain">{user?.name || "User"}</p>
                    <p className="mt-0.5 truncate text-sm text-textDim">{user?.email}</p>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    <button type="button" className="btn-secondary w-full justify-between px-4 py-2.5"
                      onClick={() => { setProfileOpen(false); navigate("/app/profile"); }}>
                      Profile <span className="text-textSoft text-xs">/profile</span>
                    </button>
                    <button type="button" className="btn-secondary w-full justify-between px-4 py-2.5"
                      onClick={() => setCompactMode((prev) => !prev)}>
                      {compactMode ? "Comfort spacing" : "Compact spacing"}
                      <span className="text-textSoft text-xs">{compactMode ? "On" : "Off"}</span>
                    </button>
                    <button type="button" onClick={handleLogout} className="btn-primary w-full px-4 py-2.5">
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[14px] border border-slate-200 bg-white/92 text-textMain lg:hidden"
              onClick={() => { setMenuOpen((prev) => !prev); setProfileOpen(false); }}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
            >
              {menuOpen ? <Close /> : <Menu />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="mt-2.5 rounded-[18px] border border-slate-200 bg-white p-3 shadow-[0_12px_28px_rgba(12,30,63,0.08)] lg:hidden">
            <div className="grid gap-1.5">
              {items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-3 rounded-[14px] border px-3 py-2.5 text-sm font-semibold transition ${
                      isActive
                        ? "border-[#9fd4ff] bg-[linear-gradient(135deg,rgba(23,105,255,0.10)_0%,rgba(19,163,179,0.12)_100%)] text-[#1453cf]"
                        : "border-slate-200 bg-[#fbfdff] text-textMain"
                    }`
                  }
                >
                  <item.icon />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button type="button" className="btn-secondary w-full px-4 py-2.5" onClick={() => setCompactMode((prev) => !prev)}>
                {compactMode ? "Comfort" : "Compact"}
              </button>
              <button type="button" onClick={handleLogout} className="btn-primary w-full px-4 py-2.5">Logout</button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

export default TopNavbar;
