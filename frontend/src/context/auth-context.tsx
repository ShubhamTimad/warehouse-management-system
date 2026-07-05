import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import { api } from "../lib/api";
import { clearSession, getStoredUser, getTokens, setStoredUser, setTokens } from "../lib/auth";
import { canAccessAdmin, canAccessWarehouse } from "../lib/permissions";
import type { LoginResponse, TokenPair, UserMe } from "../types/api";

type AuthStatus = "loading" | "authenticated" | "anonymous";

interface LoginOutcomeAuthenticated {
  kind: "authenticated";
  user: UserMe;
}

interface LoginOutcomeMfaChallenge {
  kind: "mfa-challenge";
  challengeToken: string;
  expiresIn: number;
}

interface LoginOutcomeMfaSetup {
  kind: "mfa-setup";
  setupToken: string;
  expiresIn: number;
}

export type LoginOutcome =
  | LoginOutcomeAuthenticated
  | LoginOutcomeMfaChallenge
  | LoginOutcomeMfaSetup;

interface AuthContextValue {
  status: AuthStatus;
  user: UserMe | null;
  permissions: string[];
  canOpenAdmin: boolean;
  canOpenWorkspace: boolean;
  login: (identifier: string, password: string) => Promise<LoginOutcome>;
  verifyMfa: (challengeToken: string, otp: string) => Promise<UserMe>;
  initMfaSetup: (setupToken: string) => Promise<{ otpauth_url: string; account_name: string }>;
  completeMfaSetup: (setupToken: string, otp: string) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<UserMe>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isTokenPair(payload: LoginResponse): payload is TokenPair {
  return "access_token" in payload && "refresh_token" in payload;
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<UserMe | null>(getStoredUser());

  useEffect(() => {
    const storedTokens = getTokens();

    if (!storedTokens) {
      setStatus("anonymous");
      setUser(null);
      return;
    }

    void refreshProfile().catch(() => {
      clearSession();
      setUser(null);
      setStatus("anonymous");
    });
  }, []);

  async function refreshProfile(): Promise<UserMe> {
    const profile = await api.get<UserMe>("/me", { auth: true });
    setStoredUser(profile);
    setUser(profile);
    setStatus("authenticated");
    return profile;
  }

  async function login(identifier: string, password: string): Promise<LoginOutcome> {
    const payload = await api.post<LoginResponse>("/login", {
      email: identifier,
      password,
      client_type: "web",
    });

    if (isTokenPair(payload)) {
      setTokens(payload);
      const profile = await refreshProfile();
      return { kind: "authenticated", user: profile };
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

  async function verifyMfa(challengeToken: string, otp: string): Promise<UserMe> {
    const tokens = await api.post<TokenPair>("/auth/mfa/verify", {
      challenge_token: challengeToken,
      otp,
      client_type: "web",
    });
    setTokens(tokens);
    return refreshProfile();
  }

  function initMfaSetup(setupToken: string) {
    return api.post<{ otpauth_url: string; account_name: string }>("/auth/mfa/setup/init", {
      setup_token: setupToken,
    });
  }

  async function completeMfaSetup(setupToken: string, otp: string): Promise<void> {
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

  const value = useMemo<AuthContextValue>(() => {
    const permissions = user?.permissions ?? [];
    const isSuperuser = user?.is_superuser ?? false;

    return {
      status,
      user,
      permissions,
      canOpenAdmin: canAccessAdmin(permissions, isSuperuser),
      canOpenWorkspace: canAccessWarehouse(permissions, isSuperuser),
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
