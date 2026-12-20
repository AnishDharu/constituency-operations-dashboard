import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiRequest, setUnauthorizedHandler } from "../services/api.js";

const AUTH_STORAGE_KEY = "constituency_auth";
const AuthContext = createContext(null);

function loadStoredAuth() {
  try {
    const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.token && parsed?.username && parsed?.role) {
      return parsed;
    }
  } catch {
    // Ignore invalid sessionStorage data and require a fresh login.
  }
  return null;
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(loadStoredAuth);

  const logout = useCallback(() => {
    try {
      const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed?.username) {
        localStorage.removeItem(`grievance_draft_${parsed.username}`);
      }
    } catch {
      // Ignore storage errors during logout.
    }
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    setAuth(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(async (username, password) => {
    const data = await apiRequest("/api/login", {
      method: "POST",
      body: { username, password },
      auth: false,
    });

    const session = {
      token: data.access_token,
      username: data.username,
      role: data.role,
    };
    sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
    setAuth(session);
    return session;
  }, []);

  const value = {
    token: auth?.token || null,
    username: auth?.username || null,
    role: auth?.role || null,
    isAuthenticated: Boolean(auth?.token),
    isCoordinator: auth?.role === "coordinator",
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }
  return context;
}
