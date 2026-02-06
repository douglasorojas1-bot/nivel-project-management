import { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  initials?: string;
  role?: string;
}

interface UserContextType {
  user: User | null;
  isLoggedIn: boolean;
  login: (userData: User) => void;
  logout: () => void;
  loading: boolean;
}

const UserContext = createContext<UserContextType | null>(null);

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Check for existing session on mount
  useEffect(() => {
    // Migrate from old keys and prefer new brand key
    const savedNivel = localStorage.getItem("nivel_user");
    const savedPreclude = localStorage.getItem("preclude_user");
    const savedPendulum = localStorage.getItem("pendulum_user");
    const savedLegacy = localStorage.getItem("projectrojas_user");
    const raw = savedNivel ?? savedPreclude ?? savedPendulum ?? savedLegacy;
    if (raw) {
      try {
        setUser(JSON.parse(raw));
        // Migrate old keys to new Nivel brand
        if ((savedLegacy || savedPendulum || savedPreclude) && !savedNivel) {
          localStorage.setItem("nivel_user", raw);
          localStorage.removeItem("projectrojas_user");
          localStorage.removeItem("pendulum_user");
          localStorage.removeItem("preclude_user");
        }
      } catch (error) {
        console.error("Failed to parse saved user:", error);
        localStorage.removeItem("nivel_user");
        localStorage.removeItem("preclude_user");
        localStorage.removeItem("pendulum_user");
        localStorage.removeItem("projectrojas_user");
      }
    }
    setLoading(false);
  }, []);

  const login = (userData: User) => {
    setUser(userData);
    localStorage.setItem("nivel_user", JSON.stringify(userData));
  };

  const logout = () => {
    setUser(null);

    // Fix #4: Clear ALL user-specific and sensitive data from localStorage.
    // Previously only "nivel_user" was removed, leaving session artifacts,
    // security profiles, cached project data, and offline mutations behind.
    const keysToRemove = [
      // Identity & auth
      "nivel_user",
      "preclude_user",
      "pendulum_user",
      "projectrojas_user",
      // Security & session
      "nivel_login_attempts",
      "nivel_security_profile",
      "nivel_trusted_devices",
      // Onboarding
      "nivel_onboarding_complete",
      // Offline mutation queue (critical — prevents cross-user replay, Fix #5)
      "offline-mutation-queue",
      // Project context
      "currentProjectId",
      "selectedProjectId",
      // Dashboard data
      "dailyDollarMeterHistory_v1",
    ];
    keysToRemove.forEach((key) => localStorage.removeItem(key));

    // Remove all cache-prefixed entries (project-*, tasks-*, all-projects, earnedValueHistory_*)
    const prefixes = ["project-", "tasks-", "all-projects", "earnedValueHistory_", "split-"];
    const dynamicKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && prefixes.some((p) => key.startsWith(p))) {
        dynamicKeys.push(key);
      }
    }
    dynamicKeys.forEach((key) => localStorage.removeItem(key));

    // Also clear sessionStorage
    sessionStorage.clear();
  };

  return (
    <UserContext.Provider value={{
      user,
      isLoggedIn: !!user,
      login,
      logout,
      loading
    }}>
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error("useUser must be used within a UserProvider");
  }
  return context;
}
