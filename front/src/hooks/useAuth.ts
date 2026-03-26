import { useCallback, useMemo, useState } from "react";
import { login as apiLogin } from "../api/auth";
import { updateSocketAuth, disconnectSocket } from "../api/socket";

const TOKEN_KEY = "auth_token";
const ROLE_KEY = "auth_role";

function readToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function readRole(): "organizer" | "player" | null {
  try {
    const role = localStorage.getItem(ROLE_KEY);
    if (role === "organizer" || role === "player") return role;
    return null;
  } catch {
    return null;
  }
}

export function useAuth() {
  const [token, setToken] = useState<string | null>(() => readToken());
  const [role, setRole] = useState<"organizer" | "player" | null>(() =>
    readRole(),
  );

  const decodeRoleFromToken = useCallback(
    (jwt: string): "organizer" | "player" | null => {
      try {
        const payload = jwt.split(".")[1];
        if (!payload) return null;
        const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
        const decoded = atob(normalized);
        const json = JSON.parse(decoded);
        const nextRole = json?.role;
        return nextRole === "organizer" || nextRole === "player"
          ? nextRole
          : null;
      } catch {
        return null;
      }
    },
    [],
  );

  const setUserRole = useCallback((nextRole: "organizer" | "player") => {
    try {
      localStorage.setItem(ROLE_KEY, nextRole);
    } catch {
      // ignore storage errors
    }
    setRole(nextRole);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await apiLogin(email, password);
      if (data.token) {
        try {
          localStorage.setItem(TOKEN_KEY, data.token);
        } catch {
          // ignore storage errors
        }
        setToken(data.token);
        const nextRole = decodeRoleFromToken(data.token);
        if (nextRole) {
          setUserRole(nextRole);
        }
        updateSocketAuth(data.token);
      }
      return data;
    },
    [decodeRoleFromToken, setUserRole],
  );

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(ROLE_KEY);
    } catch {
      // ignore storage errors
    }
    setToken(null);
    setRole(null);
    disconnectSocket();
  }, []);

  const isAuthenticated = useMemo(() => Boolean(token), [token]);

  const getToken = useCallback(() => token, [token]);

  return {
    login,
    logout,
    isAuthenticated,
    getToken,
    role,
    setUserRole,
  };
}
