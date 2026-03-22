import { NavLink } from "react-router-dom";
import { Home, PlusSquare, Search, Shield, UserCircle } from "./icons";
import { useAuth } from "../context/AuthContext";

const baseItems = [
  { to: "/app", label: "Home", icon: Home, end: true },
  { to: "/app/search", label: "Search", icon: Search },
  { to: "/app/add-property", label: "List", icon: PlusSquare },
  { to: "/app/profile", label: "Profile", icon: UserCircle }
];

function MobileNav() {
  const { user } = useAuth();
  const items =
    user?.role === "admin"
      ? [...baseItems, { to: "/app/admin", label: "Admin", icon: Shield }]
      : baseItems;

  return (
    <nav className="fixed bottom-3 left-1/2 z-40 w-[calc(100%-1rem)] max-w-lg -translate-x-1/2 rounded-[22px] border border-slate-200 bg-gradient-to-r from-white/92 via-[#f7fbff]/90 to-[#eef6ff]/88 p-1.5 shadow-premium backdrop-blur-xl xl:hidden">
      <div className="grid grid-cols-5 gap-1">
        {items.slice(0, 5).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center rounded-[18px] py-2 text-[10px] font-semibold transition ${
                isActive ? "bg-gradient-to-r from-[#0f6ef6] to-[#0b53c2] text-white shadow-soft" : "text-textDim hover:bg-panelSoft hover:text-textMain"
              }`
            }
          >
            <item.icon />
            <span className="mt-1">{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export default MobileNav;
