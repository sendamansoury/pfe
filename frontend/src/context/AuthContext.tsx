import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { AUTH_EXPIRED_EVENT } from "../api/client";

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  role: "admin" | "engineer" | "monitor";   // comes from DB column — never inferred from email
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState>({
  user: null,
  token: null,
  isAuthenticated: false,
  login: async () => {},
  logout: () => {},
});

const TOKEN_KEY = "noc_access_token";
const USER_KEY  = "noc_user";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try { return JSON.parse(localStorage.getItem(USER_KEY) ?? "null"); }
    catch { return null; }
  });
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_KEY)
  );

  // Clear localStorage on logout (token already written in login() before state update)
  useEffect(() => {
    if (!token && !user) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
  }, [token, user]);

  const logout = useCallback(() => {
    // Fire-and-forget: log the logout action before clearing state
    const storedToken = localStorage.getItem(TOKEN_KEY);
    if (storedToken) {
      fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${storedToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }).catch(() => {});
    }
    setToken(null);
    setUser(null);
  }, []);

  // When any API call returns 401 → logout without page reload
  useEffect(() => {
    const handle = () => logout();
    window.addEventListener(AUTH_EXPIRED_EVENT, handle);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handle);
  }, [logout]);

  const login = async (email: string, password: string) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail ?? "Identifiants incorrects");
    }
    const data = await res.json();
    // Write to localStorage FIRST — DataContext reads from localStorage on mount,
    // so the token must be there before React re-renders and mounts DataProvider.
    localStorage.setItem(TOKEN_KEY, data.access_token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    // Role is taken from the server response (DB field), never derived from email
    setToken(data.access_token);
    setUser(data.user as AuthUser);
  };

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated: !!token && !!user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
