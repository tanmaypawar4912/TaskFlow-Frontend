import { useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  Command,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  SquareCheckBig,
  Sun,
  X,
} from "lucide-react";

import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import Toast from "../components/Toast";

import { Sparkles, CalendarDays, Timer, CalendarClock } from "lucide-react";
import { Workspace, Alerts } from "../Workspace";
export default function AppLayout() {
  const { user } = useAuth();
  return (
    <Workspace key={user?.id}>
      <Shell />
    </Workspace>
  );
}
function Shell() {
  const { user, logout } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();

  const [collapsed, setCollapsed] = useState(
    () => window.innerWidth > 900 && localStorage.getItem("tf-mini") === "1",
  );
  useEffect(() => {
    if (window.innerWidth > 900)
      localStorage.setItem("tf-mini", collapsed ? "1" : "0");
  }, [collapsed]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState(false);
  const [toast, setToast] = useState("");

  const navigate = useNavigate();
  const location = useLocation();

  const nav = useMemo(
    () =>
      [
        ["/dashboard", "Overview", LayoutDashboard],
        ["/tasks", "My Tasks", SquareCheckBig],
        ["/assistant", "Ask TaskFlow", Sparkles],
        ["/planner", "Daily planner", CalendarClock],
        ["/calendar", "Calendar", CalendarDays],
        ["/focus", "Focus", Timer],
        ["/inbox", "Inbox", Bell],
        ["/analytics", "Analytics", BarChart3],
        ["/settings", "Settings", Settings],
      ] as const,
    [],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;

      const typing =
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
        target.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickSearch(true);
        return;
      }

      if (!typing && e.key.toLowerCase() === "n") {
        navigate("/tasks?new=1");
      }

      if (!typing && e.key === "/") {
        e.preventDefault();
        setQuickSearch(true);
      }

      if (e.key === "Escape") {
        setMobileOpen(false);
        setQuickSearch(false);
      }
    };

    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [navigate]);

  useEffect(() => {
    setMobileOpen(false);
    setQuickSearch(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  /**
   * Desktop:
   * - Collapse / expand sidebar.
   *
   * Mobile:
   * - Collapse button acts as "Close navigation".
   * - Sidebar returns to normal mobile width state.
   */
  const handleCollapse = () => {
    const isMobile = window.matchMedia("(max-width: 900px)").matches;

    if (isMobile) {
      setMobileOpen(false);
      setCollapsed(false);
      return;
    }

    setCollapsed((previous) => !previous);
  };

  const signOut = async () => {
    await logout();

    navigate("/login", {
      replace: true,
    });
  };

  const firstName = user?.name?.split(" ")[0] || "there";

  const openMobileNavigation = () => {
    setCollapsed(false);
    setMobileOpen(true);
  };

  const closeMobileNavigation = () => {
    setMobileOpen(false);
  };

  return (
    <div className="app-shell">
      {/* SIDEBAR */}
      <aside
        className={`sidebar ${
          collapsed ? "collapsed" : ""
        } ${mobileOpen ? "mobile-open" : ""}`}
      >
        <div className="side-top">
          <Logo compact={collapsed} />

          {mobileOpen && (
            <button
              className="icon-btn mobile-only"
              onClick={closeMobileNavigation}
              aria-label="Close navigation"
              type="button"
            >
              <X />
            </button>
          )}
        </div>

        <button
          aria-label="New task"
          title="New task"
          className="create-side"
          onClick={() => {
            setMobileOpen(false);
            navigate("/tasks?new=1");
          }}
          type="button"
        >
          <Plus size={18} />
          <span>New task</span>
        </button>

        <nav aria-label="Main navigation">
          {nav.map(([to, label, Icon]) => (
            <NavLink
              key={to}
              title={label}
              aria-label={label}
              to={to}
              className={({ isActive }) => (isActive ? "active" : "")}
              onClick={() => {
                setMobileOpen(false);
              }}
            >
              <Icon size={19} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="side-bottom">
          <NavLink
            to="/settings"
            className="mini-profile"
            onClick={() => {
              setMobileOpen(false);
            }}
          >
            <div className="avatar">
              {user?.name?.[0]?.toUpperCase() || "?"}
            </div>

            <div className="profile-text">
              <strong>{user?.name || "TaskFlow user"}</strong>

              <span>{user?.email || ""}</span>
            </div>
          </NavLink>

          <button
            title="Sign out"
            aria-label="Sign out"
            className="side-action"
            onClick={signOut}
            type="button"
          >
            <LogOut size={17} />
            <span>Sign out</span>
          </button>

          <button
            className="collapse-btn"
            onClick={handleCollapse}
            aria-label={
              mobileOpen
                ? "Close navigation"
                : collapsed
                  ? "Expand sidebar"
                  : "Collapse sidebar"
            }
            type="button"
          >
            {mobileOpen ? (
              <>
                <X size={18} />
                <span>Close</span>
              </>
            ) : collapsed ? (
              <ChevronRight size={18} />
            ) : (
              <>
                <ChevronLeft size={18} />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* MOBILE BACKDROP */}
      {mobileOpen && (
        <button
          className="mobile-shade"
          aria-label="Close navigation"
          onClick={closeMobileNavigation}
          type="button"
        />
      )}

      {/* MAIN */}
      <main className="main">
        {/* DESKTOP HEADER */}
        <header className="desktop-header">
          <div className="header-context">
            <span className="header-dot" />

            <span>
              {location.pathname === "/dashboard"
                ? `Workspace  /  ${firstName}`
                : nav.find(([url]) => url === location.pathname)?.[1]}
            </span>
          </div>

          <div className="header-actions">
            <button
              className="search-trigger"
              onClick={() => setQuickSearch(true)}
              type="button"
            >
              <Search size={17} />

              <span>Search tasks</span>

              <kbd>⌘ K</kbd>
            </button>

            <button
              className="icon-btn"
              title="Notifications"
              onClick={() => navigate("/inbox")}
              type="button"
            >
              <Alerts />
            </button>

            <button
              className="icon-btn"
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
              aria-label="Toggle theme"
              title="Toggle theme"
              type="button"
            >
              {resolvedTheme === "dark" ? (
                <Sun size={19} />
              ) : (
                <Moon size={19} />
              )}
            </button>

            <button
              className="avatar user-avatar"
              onClick={() => navigate("/settings")}
              title="Open profile"
              type="button"
            >
              {user?.name?.[0]?.toUpperCase() || "?"}
            </button>
          </div>
        </header>

        {/* MOBILE HEADER */}
        <header className="mobile-header">
          <button
            className="icon-btn"
            onClick={openMobileNavigation}
            aria-label="Open navigation"
            type="button"
          >
            <Menu />
          </button>

          <Logo />

          <div className="mobile-head-actions">
            <button
              aria-label="Inbox"
              className="icon-btn"
              onClick={() => navigate("/inbox")}
            >
              <Alerts />
            </button>
            <button
              className="icon-btn"
              onClick={() => setQuickSearch(true)}
              aria-label="Search"
              type="button"
            >
              <Search />
            </button>

            <button
              className="icon-btn"
              onClick={() =>
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
              }
              aria-label="Toggle theme"
              type="button"
            >
              {resolvedTheme === "dark" ? <Sun /> : <Moon />}
            </button>
          </div>
        </header>

        <Outlet />
        <nav className="dock" aria-label="Quick navigation">
          {[nav[0], nav[1], nav[2], nav[4]].map(([to, name, I]) => (
            <NavLink key={to} to={to}>
              <I size={20} />
              {name.split(" ").pop() === "Tasks"
                ? "Tasks"
                : to === "/assistant"
                  ? "Ask AI"
                  : name}
            </NavLink>
          ))}
          <button onClick={openMobileNavigation}>
            <Menu size={20} />
            More
          </button>
        </nav>
        {location.pathname !== "/assistant" && (
          <NavLink className="ask" to="/assistant" aria-label="Ask TaskFlow">
            <Sparkles />
          </NavLink>
        )}
      </main>

      {/* COMMAND CENTER */}
      {quickSearch && (
        <div
          className="command-backdrop"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) {
              setQuickSearch(false);
            }
          }}
        >
          <div className="command-dialog">
            <div className="command-head">
              <div>
                <p className="eyebrow">COMMAND CENTER</p>

                <h2>What do you need?</h2>
              </div>

              <button
                className="icon-btn"
                onClick={() => setQuickSearch(false)}
                type="button"
                aria-label="Close command center"
              >
                <X />
              </button>
            </div>

            <div className="command-input">
              <Command size={18} />

              <input
                autoFocus
                placeholder="Search tasks and press Enter"
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    navigate(
                      "/tasks?search=" +
                        encodeURIComponent(event.currentTarget.value.trim()),
                    );
                    setQuickSearch(false);
                  }
                  if (event.key === "Escape") {
                    setQuickSearch(false);
                  }
                }}
              />

              <kbd>ESC</kbd>
            </div>

            <div className="command-grid">
              {[
                ["New task", () => navigate("/tasks?new=1")],
                ["My tasks", () => navigate("/tasks")],
                ["Overview", () => navigate("/dashboard")],
                ["Analytics", () => navigate("/analytics")],
                ["Settings", () => navigate("/settings")],
                [
                  "Toggle theme",
                  () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
                ],
              ].map(([label, fn]) => (
                <button
                  key={label as string}
                  onClick={() => {
                    (fn as () => void)();

                    setQuickSearch(false);
                  }}
                  type="button"
                >
                  {label as string}

                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TOAST */}
      {toast && <Toast message={toast} onClose={() => setToast("")} />}
    </div>
  );
}
