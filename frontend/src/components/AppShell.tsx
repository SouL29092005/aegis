import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import {
  Activity,
  ChevronDown,
  KeyRound,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  Eye,
  EyeOff,
} from "lucide-react";
import { Sidebar } from "./Sidebar";

const titles: Record<string, { heading: string; sub: string }> = {
  "/": {
    heading: "Good to see you",
    sub: "Here’s what’s happening across your workspace.",
  },
  "/recognition": {
    heading: "Live recognition",
    sub: "A private, real-time view of your camera stream.",
  },
  "/enrollment": {
    heading: "Enroll a person",
    sub: "Build a trusted identity profile—with explicit consent.",
  },
  "/users": {
    heading: "People directory",
    sub: "Manage enrolled profiles and their biometric data.",
  },
  "/analytics": {
    heading: "Analytics & evaluation",
    sub: "Understand usage, latency, and measured model quality.",
  },
  "/model": {
    heading: "Model & privacy",
    sub: "Understand what runs under the hood and how data is protected.",
  },
};

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false);
  const [keyOpen, setKeyOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">(() =>
    localStorage.getItem("aegis-theme") === "light" ? "light" : "dark",
  );
  const [apiKey, setApiKey] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const location = useLocation();
  const page = titles[location.pathname] ?? titles["/"];
  useEffect(
    () => setApiKey(sessionStorage.getItem("aegis-api-key") ?? ""),
    [keyOpen],
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("aegis-theme", theme);
  }, [theme]);

  function saveKey(event: React.FormEvent) {
    event.preventDefault();
    sessionStorage.setItem("aegis-api-key", apiKey.trim());
    setKeyOpen(false);
    window.location.reload();
  }

  return (
    <div className="app-shell">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
      />
      <main className="main-panel">
        <header className="topbar">
          <button
            className="mobile-menu"
            onClick={() => setCollapsed((value) => !value)}
            aria-label="Toggle menu"
          >
            <Menu size={19} />
          </button>
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-slash">/</span>
            <strong>{page.heading}</strong>
          </div>
          <div className="topbar-actions">
            <span className="environment-pill">
              <span /> LOCAL ENVIRONMENT
            </span>
            <button
              className="icon-button"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              title="Toggle theme"
              onClick={() =>
                setTheme((value) => (value === "dark" ? "light" : "dark"))
              }
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              className="icon-button"
              aria-label="Privacy and key settings"
              onClick={() => setKeyOpen(true)}
              title="API access key"
            >
              <KeyRound size={17} />
            </button>
            <div className="profile-chip">
              <div className="profile-avatar">A</div>
              <div className="profile-meta">
                <strong>Admin</strong>
                <span>Workspace owner</span>
              </div>
              <ChevronDown size={14} className="profile-chevron" />
            </div>
          </div>
        </header>
        <div className="page-wrap">
          <div className="page-heading">
            <div>
              <div className="eyebrow">
                <Activity size={13} /> AEGIS CONSOLE
              </div>
              <h1>{page.heading}</h1>
              <p>{page.sub}</p>
            </div>
            <div className="secure-tag">
              <ShieldCheck size={14} /> Consent-first
            </div>
          </div>
          <Outlet />
        </div>
        <footer className="app-footer">
          <span>AEGIS · PRIVATE BY DESIGN</span>
          <span>
            <span className="footer-dot" /> All biometric processing requires
            consent
          </span>
        </footer>
      </main>
      {keyOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setKeyOpen(false);
          }}
        >
          <form className="modal-card" onSubmit={saveKey}>
            <div className="modal-icon">
              <KeyRound size={20} />
            </div>
            <h2>API access</h2>
            <p>
              Enter the local API key configured in <code>backend/.env</code>.
              It is kept in this browser session only.
            </p>
            <label className="field-label" htmlFor="api-key">
              X-API-Key
            </label>
            <div className="password-input-wrapper">
              <input
                id="api-key"
                className="text-input"
                type={showApiKey ? "text" : "password"}
                autoComplete="off"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowApiKey((prev) => !prev)}
                aria-label={showApiKey ? "Hide API key" : "Show API key"}
              >
                {showApiKey ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="button button-quiet"
                onClick={() => {
                  sessionStorage.removeItem("aegis-api-key");
                  setKeyOpen(false);
                  window.location.reload();
                }}
              >
                Clear key
              </button>
              <button type="submit" className="button button-primary">
                <KeyRound size={15} /> Save for session
              </button>
            </div>
            <div className="modal-footnote">
              <ShieldCheck size={14} /> Do not expose a shared production key to
              browser clients.
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
