import { Link, useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { UserProfileDropdown } from '@/components/user-profile-dropdown';
import { useUser } from '@/contexts/user-context';
import {
  Home,
  LayoutDashboard,
  FolderKanban,
  Calendar,
  BarChart3,
  Settings,
  LogIn,
  Menu,
  X
} from 'lucide-react';
import { useState } from 'react';

const publicNavItems = [
  { to: '/', icon: Home, label: 'Home' },
  { to: '/login', icon: LogIn, label: 'Sign In' },
];

const appNavItems = [
  { to: '/', icon: Home, label: 'Home' },
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/projects', icon: FolderKanban, label: 'Projects' },
  { to: '/schedule', icon: Calendar, label: 'Schedule' },
  { to: '/reports', icon: BarChart3, label: 'Reports' },
  { to: '/permissions', icon: Settings, label: 'Permissions' },
];

// Modern Pendulum Icon Component - Clean and Contemporary
const PendulumIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 64 64"
    className={className}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Pivot point - solid and modern */}
    <circle
      cx="32"
      cy="8"
      r="3"
      fill="currentColor"
      opacity="1"
    />
    
    {/* Support structure - clean lines */}
    <path
      d="M20 8 L44 8 M28 6 L28 10 M36 6 L36 10"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      opacity="0.8"
    />

    {/* Pendulum rod - sleek and precise */}
    <line
      x1="32"
      y1="11"
      x2="32"
      y2="48"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      opacity="0.9"
    />

    {/* Pendulum bob - weighted and modern */}
    <circle
      cx="32"
      cy="52"
      r="6"
      fill="currentColor"
      opacity="0.95"
    />
    
    {/* Inner detail on bob */}
    <circle
      cx="32"
      cy="52"
      r="3"
      fill="none"
      stroke="currentColor"
      strokeWidth="0.8"
      opacity="0.6"
    />

    {/* Motion arc indicators - suggesting movement */}
    <path
      d="M18 45 Q32 40 46 45"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      fill="none"
      opacity="0.4"
      strokeDasharray="2,3"
    />
    
    <path
      d="M22 48 Q32 44 42 48"
      stroke="currentColor"
      strokeWidth="0.8"
      strokeLinecap="round"
      fill="none"
      opacity="0.3"
      strokeDasharray="1,2"
    />
  </svg>
);

export default function Navigation() {
  const [location] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isLoggedIn } = useUser();

  return (
    <nav className="fixed top-0 left-0 right-0 bg-card shadow-sm border-b border-border backdrop-blur-sm z-50">
      <div className="mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <div className="flex items-center">
            <div className="flex-shrink-0 flex items-center">
              <Link to="/" className="flex items-center hover:opacity-90 transition-opacity" data-testid="link-logo-home" aria-label="Home">
                <PendulumIcon
                  className="h-10 w-10 text-primary flex-shrink-0"
                  data-testid="icon-logo"
                />
                <span className="text-xl font-bold text-foreground ml-3">Pendulum</span>
              </Link>
            </div>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-4">
            {(isLoggedIn ? appNavItems : publicNavItems).filter(item => !(item.to === '/login' && isLoggedIn)).map(({ to, icon: Icon, label }) => (
              <Link
                key={to}
                to={to}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
                  location === to
                    ? 'bg-primary/10 text-primary border border-primary/20 shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent/50 hover:shadow-sm'
                }`}
              >
                <Icon className="inline-block w-4 h-4 mr-2" />
                {label}
              </Link>
            ))}
            <ThemeToggle />
            {isLoggedIn && user ? (
              <UserProfileDropdown user={user} />
            ) : (
              <Link href="/login">
                <Button variant="outline" size="sm">
                  <LogIn className="h-4 w-4 mr-2" />
                  Sign In
                </Button>
              </Link>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center space-x-2">
            <ThemeToggle />
            {isLoggedIn && user ? (
              <UserProfileDropdown user={user} />
            ) : (
              <Link href="/login">
                <Button variant="outline" size="sm">
                  <LogIn className="h-4 w-4 mr-2" />
                  Sign In
                </Button>
              </Link>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden">
          <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3 bg-card border-t border-border">
            {(isLoggedIn ? appNavItems : publicNavItems).filter(item => !(item.to === '/login' && isLoggedIn)).map(({ to, icon: Icon, label }) => (
              <Link
                key={to}
                to={to}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-4 py-2 rounded-md text-base font-medium transition-all duration-200 ${
                  location === to
                    ? 'bg-primary/10 text-primary border border-primary/20 shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent/50 hover:shadow-sm'
                }`}
              >
                <Icon className="inline-block w-4 h-4 mr-3" />
                {label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </nav>
  );
}
