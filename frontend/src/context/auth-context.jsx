import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import {
  clearSession,
  getStoredUser,
  getTokens,
  setStoredUser,
  setTokens,
} from "../lib/auth";
import { canAccessAdmin, canAccessWarehouse } from "../lib/permissions";

const AuthContext = createContext(null);

function isTokenPair(payload) {
  return "access_token" in payload && "refresh_token" in payload;
}

export function AuthProvider({ children }) {
  const [status, setStatus] = useState(() => (getTokens() && getStoredUser() ? "authenticated" : "loading"));
  const [user, setUser] = useState(getStoredUser());

  useEffect(() => {
    const storedTokens = getTokens();
    const cachedUser = getStoredUser();

    if (!storedTokens) {
      setStatus("anonymous");
      setUser(null);
      return;
    }

    // Show cached session immediately so login → workspace is not blocked on /me.
    if (cachedUser) {
      setUser(cachedUser);
      setStatus("authenticated");
    }

    void refreshProfile().catch(() => {
      clearSession();
      setUser(null);
      setStatus("anonymous");
    });
  }, []);

  async function refreshProfile() {
    const profile = await api.get("/me", { auth: true });
    setStoredUser(profile);
    setUser(profile);
    setStatus("authenticated");
    return profile;
  }

  async function login(identifier, password, loginPortal) {
    const payload = await api.post("/login", {
      email: identifier,
      password,
      client_type: "web",
      login_portal: loginPortal,
    });

    if (isTokenPair(payload)) {
      setTokens(payload);
      // Don't hang forever on /me if the API is busy — show workspace ASAP.
      try {
        const profile = await Promise.race([
          refreshProfile(),
          new Promise((_, reject) => {
            setTimeout(() => reject(new Error("Profile load timed out")), 10000);
          }),
        ]);
        return { kind: "authenticated", user: profile };
      } catch {
        const cached = getStoredUser();
        if (cached) {
          setUser(cached);
          setStatus("authenticated");
          void refreshProfile().catch(() => {});
          return { kind: "authenticated", user: cached };
        }
        // Still try a normal profile fetch once (may be slower but needed for permissions).
        const profile = await refreshProfile();
        return { kind: "authenticated", user: profile };
      }
    }

    if (payload.setup_required) {
      return {
        kind: "mfa-setup",
        setupToken: payload.setup_token,
        expiresIn: payload.expires_in,
      };
    }

    return {
      kind: "mfa-challenge",
      challengeToken: payload.challenge_token,
      expiresIn: payload.expires_in,
    };
  }

  async function verifyMfa(challengeToken, otp) {
    const tokens = await api.post("/auth/mfa/verify", {
      challenge_token: challengeToken,
      otp,
      client_type: "web",
    });
    setTokens(tokens);
    return refreshProfile();
  }

  function initMfaSetup(setupToken) {
    return api.post("/auth/mfa/setup/init", {
      setup_token: setupToken,
    });
  }

  async function completeMfaSetup(setupToken, otp) {
    await api.post("/auth/mfa/setup/verify", {
      setup_token: setupToken,
      otp,
    });
  }

  function logout() {
    clearSession();
    setUser(null);
    setStatus("anonymous");
  }

  const value = useMemo(() => {
    const permissions = user?.permissions ?? [];
    const isSuperuser = user?.is_superuser ?? false;
    const isAdmin = Boolean(
      isSuperuser ||
      user?.is_superadmin ||
      user?.role?.toUpperCase() === "ADMIN" ||
      user?.role_code?.toUpperCase() === "ADMIN" ||
      user?.role?.toUpperCase() === "SUPERADMIN" ||
      permissions.length > 0
    );

    return {
      status,
      user,
      permissions,
      canOpenAdmin: isAdmin || canAccessAdmin(permissions, isSuperuser),
      canOpenWorkspace: canAccessWarehouse(permissions, isSuperuser, user),
      login,
      verifyMfa,
      initMfaSetup,
      completeMfaSetup,
      logout,
      refreshProfile,
    };
  }, [status, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
