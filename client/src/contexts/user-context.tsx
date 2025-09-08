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
    // Migrate from old key and prefer new brand key
    const savedAstrolabe = localStorage.getItem("astrolabe_user");
    const savedLegacy = localStorage.getItem("projectrojas_user");
    const raw = savedAstrolabe ?? savedLegacy;
    if (raw) {
      try {
        setUser(JSON.parse(raw));
        if (savedLegacy && !savedAstrolabe) {
          localStorage.setItem("astrolabe_user", raw);
          localStorage.removeItem("projectrojas_user");
        }
      } catch (error) {
        console.error("Failed to parse saved user:", error);
        localStorage.removeItem("astrolabe_user");
        localStorage.removeItem("projectrojas_user");
      }
    }
    setLoading(false);
  }, []);

  const login = (userData: User) => {
    setUser(userData);
    localStorage.setItem("astrolabe_user", JSON.stringify(userData));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("astrolabe_user");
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
