import { Home, PlusSquare, Search, Shield, UserCircle } from "./icons";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const menu = [
  { to: "/app", label: "Dashboard", icon: Home },
  { to: "/app/add-property", label: "Add Property", icon: PlusSquare },
  { to: "/app/search", label: "Search Homes", icon: Search },
  { to: "/app/profile", label: "Profile", icon: UserCircle }
];

function Sidebar() {
  const { user, logoutCurrentDevice } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === "admin";

  async function handleLogout() {
    try {
      await logoutCurrentDevice();
    } finally {
      navigate("/login");
    }
  }
  const initials = (user?.name || "U")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside className="reveal-up sticky top-3 hidden min-h-[calc(100vh-1.5rem)] w-[15rem] shrink-0 flex-col rounded-[22px] border border-slate-200/85 bg-white/92 px-3 py-4 shadow-[0_14px_34px_rgba(14,37,79,0.08)] backdrop-blur-xl xl:flex">
      <div className="rounded-[20px] border border-white/20 bg-gradient-to-br from-[#0d2f69] via-[#134688] to-[#0f6ef6] p-4 text-white shadow-premium">
        <p className="text-[11px] uppercase tracking-[0.18em] text-blue-100/92">Smart Housing</p>
        <h1 className="mt-1.5 font-display text-[1.25rem] font-bold leading-tight">Property OS</h1>
        <p className="mt-2 text-[11px] text-blue-100/95">Compact workspace for listings and buyers.</p>
      </div>

      <div className="mt-4 flex items-center gap-3 rounded-[18px] border border-slate-200/90 bg-gradient-to-r from-white to-[#f3f8ff] px-3 py-3">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#0f6ef6] to-[#0b53c2] text-sm font-bold text-white shadow-soft">{initials}</div>
        <div>
          <p className="text-sm font-semibold text-textMain">{user?.name || "User"}</p>
          <p className="text-[11px] uppercase tracking-wide text-textDim">{user?.role || "user"} account</p>
        </div>
      </div>

      <nav className="mt-4 space-y-1.5">
        {menu.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/app"}
            className={({ isActive }) =>
              `group relative flex items-center gap-3 rounded-[18px] px-3 py-2.5 text-sm font-semibold transition ${
                isActive
                  ? "border border-accent/25 bg-white text-accent shadow-soft ring-2 ring-accent/15"
                  : "border border-transparent text-textDim hover:border-slate-200 hover:bg-white hover:text-textMain"
              }`
            }
          >
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-panelMuted text-current group-hover:bg-panelSoft">
              <item.icon />
            </span>
            <span>{item.label}</span>
          </NavLink>
        ))}
        {isAdmin ? (
          <NavLink
            to="/app/admin"
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-[18px] px-3 py-2.5 text-sm font-semibold transition ${
                isActive
                  ? "border border-amber-300/70 bg-gradient-to-r from-amber-50 to-orange-50 text-amber-800"
                  : "border border-transparent bg-panelSoft text-textDim hover:border-slate-200 hover:bg-white hover:text-textMain"
              }`
            }
          >
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-white/80">
              <Shield />
            </span>
            <span>Admin Console</span>
          </NavLink>
        ) : (
          <div className="flex items-center gap-3 rounded-[18px] border border-slate-200 bg-panelSoft px-3 py-2.5 text-sm text-textDim">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-white/80">
              <Shield />
            </span>
            Role-ready structure
          </div>
        )}
      </nav>

      <div className="mt-auto space-y-2">
        <div className="rounded-[18px] border border-slate-200 bg-white p-3.5 shadow-soft">
          <p className="text-xs uppercase tracking-wide text-textDim">Live status</p>
          <p className="mt-2 text-sm font-semibold text-textMain">Transactions and listings are online.</p>
          <p className="mt-1 text-xs text-textDim">System state: Normal</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full rounded-[18px] border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
        >
          Logout
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;
