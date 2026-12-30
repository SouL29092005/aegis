import { NavLink } from "react-router-dom";
import {
  Aperture,
  BarChart3,
  Camera,
  ChevronLeft,
  CircleHelp,
  LayoutDashboard,
  ShieldCheck,
  UsersRound,
} from "lucide-react";

const links = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/recognition", label: "Live recognition", icon: Camera },
  { to: "/enrollment", label: "Enroll a person", icon: Aperture },
  { to: "/users", label: "People", icon: UsersRound },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/model", label: "Model & privacy", icon: CircleHelp },
];

export function Sidebar({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle: () => void;
}) {
  return (
    <aside className={`sidebar ${collapsed ? "sidebar-collapsed" : ""}`}>
      <div className="brand-row">
        <div className="brand-mark">
          <Aperture size={21} strokeWidth={2.2} />
        </div>
        {!collapsed && (
          <div>
            <div className="brand-name">
              aegis<span>.</span>
            </div>
            <div className="brand-caption">FACE INTELLIGENCE</div>
          </div>
        )}
      </div>
      <div className="workspace-label">{!collapsed && "WORKSPACE"}</div>
      <nav className="nav-list" aria-label="Primary navigation">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              `nav-link ${isActive ? "nav-link-active" : ""}`
            }
          >
            <Icon size={18} strokeWidth={1.8} />
            <span>{label}</span>
            {label === "Live recognition" && !collapsed && (
              <span className="nav-live-dot" />
            )}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="privacy-card">
          <div className="privacy-icon">
            <ShieldCheck size={17} />
          </div>
          {!collapsed && (
            <div>
              <strong>Privacy first</strong>
              <span>Consent-led recognition</span>
            </div>
          )}
        </div>
        <button
          className="collapse-button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <ChevronLeft size={17} className={collapsed ? "rotate-180" : ""} />
          {!collapsed && "Collapse menu"}
        </button>
      </div>
    </aside>
  );
}
