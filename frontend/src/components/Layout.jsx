import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function Layout() {
  const { isAuthenticated, username, role, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    navigate("/dashboard", { replace: true });
  };

  const navClass = ({ isActive }) => `sidebar-link${isActive ? " active" : ""}`;

  return (
    <div className="app-shell d-flex flex-column flex-lg-row">
      <aside className="sidebar d-flex flex-column p-3">
        <div className="d-flex align-items-center justify-content-between mb-lg-3">
          <div className="d-flex align-items-center gap-2">
            <div className="sidebar-brand-mark" aria-hidden="true">CO</div>
            <div className="lh-sm">
              <div className="fw-semibold fs-6 text-white">Constituency Ops</div>
              <small className="text-white-50" style={{ fontSize: "0.72rem" }}>
                Operations Dashboard
              </small>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-outline-light d-lg-none"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label="Toggle navigation"
          >
            Menu
          </button>
        </div>

        <nav
          className={`flex-column flex-lg-grow-1 gap-1 mt-2 mt-lg-0 ${
            menuOpen ? "d-flex" : "d-none d-lg-flex"
          }`}
        >
          <NavLink
            to="/dashboard"
            className={navClass}
            onClick={() => setMenuOpen(false)}
          >
            Dashboard
          </NavLink>
          <NavLink
            to="/analytics"
            className={navClass}
            onClick={() => setMenuOpen(false)}
          >
            Analytics
          </NavLink>
          <NavLink
            to="/grievances"
            className={navClass}
            onClick={() => setMenuOpen(false)}
          >
            Grievances
          </NavLink>

          <hr className="border-light opacity-25 my-2 d-lg-none" />

          <div className="mt-lg-auto pt-lg-3">
            {isAuthenticated ? (
              <div className="sidebar-user-panel">
                <div className="small text-white-50" style={{ fontSize: "0.72rem" }}>
                  Signed in as
                </div>
                <div className="fw-semibold text-truncate text-white small">
                  {username}
                </div>
                <span className="badge text-bg-light text-capitalize mt-1 mb-2">
                  {role}
                </span>
                <button
                  type="button"
                  className="btn btn-outline-light btn-sm w-100"
                  onClick={handleLogout}
                >
                  Logout
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="btn btn-outline-light btn-sm w-100"
                onClick={() => setMenuOpen(false)}
              >
                Login
              </Link>
            )}
            <div className="text-white-50 mt-2 text-center" style={{ fontSize: "0.7rem" }}>
              Demonstration Data Only
            </div>
          </div>
        </nav>
      </aside>

      <main className="main-content flex-grow-1 py-2 px-2 px-lg-3">
        <div className="container-fluid">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
