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
    localStorage.removeItem("nivel_user");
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
