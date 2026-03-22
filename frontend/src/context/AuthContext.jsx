import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getProfile, loginUser, logoutAll, logoutSingle } from "../services/authService";
import { clearComparedHomes } from "../services/compareHomes";
import { clearPropertyNotes } from "../services/propertyNotes";
import { clearSavedHomes } from "../services/savedHomes";
import { clearVisitPlans } from "../services/visitPlanner";
import {
  clearTokens,
  clearUser,
  getTokens,
  getUser,
  saveTokens,
  saveUser
} from "../services/tokenStorage";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const initialTokens = getTokens();
  const [tokens, setTokens] = useState(initialTokens);
  const [user, setUser] = useState(getUser());
  const [loading, setLoading] = useState(Boolean(initialTokens?.access_token));

  useEffect(() => {
    async function bootstrap() {
      if (!tokens?.access_token) {
        setLoading(false);
        return;
      }
      // If user is already set (e.g. just after login()), skip re-fetching
      if (user) {
        setLoading(false);
        return;
      }
      try {
        const profile = await getProfile();
        setUser(profile);
        saveUser(profile);
      } catch {
        clearTokens();
        clearUser();
        setTokens(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    bootstrap();
  }, [tokens?.access_token]);

  const value = useMemo(
    () => ({
      user,
      tokens,
      loading,
      isAuthenticated: Boolean(tokens?.access_token && user),
      syncUser(nextUser) {
        saveUser(nextUser);
        setUser(nextUser);
      },
      async login(payload) {
        const tokenPair = await loginUser(payload);
        saveTokens(tokenPair);
        const profile = await getProfile();
        saveUser(profile);
        setUser(profile);
        setTokens(tokenPair);
      },
      logoutCurrentDevice: async () => {
        const currentUser = getUser();
        const refreshToken = getTokens()?.refresh_token;
        if (refreshToken) {
          await logoutSingle(refreshToken);
        }
        if (currentUser?.id) {
          clearSavedHomes(currentUser.id);
          clearComparedHomes(currentUser.id);
          clearVisitPlans(currentUser.id);
          clearPropertyNotes(currentUser.id);
        }
        clearTokens();
        clearUser();
        setTokens(null);
        setUser(null);
      },
      logoutAllDevices: async () => {
        const currentUser = getUser();
        await logoutAll();
        if (currentUser?.id) {
          clearSavedHomes(currentUser.id);
          clearComparedHomes(currentUser.id);
          clearVisitPlans(currentUser.id);
          clearPropertyNotes(currentUser.id);
        }
        clearTokens();
        clearUser();
        setTokens(null);
        setUser(null);
      }
    }),
    [tokens, user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
