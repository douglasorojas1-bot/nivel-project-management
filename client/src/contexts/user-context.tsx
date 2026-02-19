import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { z } from "zod";

interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  initials?: string;
  role?: string;
}

const StoredUserSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string(),
  avatar: z.string().optional(),
  initials: z.string().optional(),
  role: z.string().optional(),
});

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
        const parsed = JSON.parse(raw) as unknown;
        const validated = StoredUserSchema.safeParse(parsed);
        if (!validated.success) {
          throw new Error("Invalid stored user shape");
        }

        const safeUser: User = {
          id: validated.data.id,
          name: validated.data.name,
          email: validated.data.email,
          ...(validated.data.avatar ? { avatar: validated.data.avatar } : {}),
          ...(validated.data.initials ? { initials: validated.data.initials } : {}),
          ...(validated.data.role ? { role: validated.data.role } : {}),
        };
        setUser(safeUser);

        // Persist a sanitized value (strips unknown keys / bad shapes)
        localStorage.setItem("nivel_user", JSON.stringify(safeUser));

        // Migrate old keys to new Nivel brand
        if (savedLegacy || savedPendulum || savedPreclude) {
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
    const validated = StoredUserSchema.safeParse(userData);
    if (!validated.success) {
      console.warn("Refusing to persist invalid user payload to localStorage");
      setUser(null);
      localStorage.removeItem("nivel_user");
      return;
    }
    const safeUser = validated.data as User;
    setUser(safeUser);
    localStorage.setItem("nivel_user", JSON.stringify(safeUser));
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
      // Onboarding (legacy boolean flag)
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
    // Keep per-user onboarding counters so returning users do not re-trigger the tour each login.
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
