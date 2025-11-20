import { Link, useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { UserProfileDropdown } from '@/components/user-profile-dropdown';
import { useUser } from '@/contexts/user-context';
import NivelLogo from '@/components/nivel-logo';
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
  { to: '/v2', icon: Home, label: 'Home V2' },
  { to: '/login', icon: LogIn, label: 'Sign In' },
];

const appNavItems = [
  { to: '/', icon: Home, label: 'Home' },
  { to: '/v2', icon: Home, label: 'Home V2' },
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/projects', icon: FolderKanban, label: 'Projects' },
  { to: '/schedule', icon: Calendar, label: 'Plan & Tasks' },
  { to: '/reports', icon: BarChart3, label: 'Reports' },
];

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
                <NivelLogo className="h-10 w-10 flex-shrink-0" data-testid="icon-logo" />
                <span className="text-xl font-bold text-foreground ml-3">Nivel</span>
              </Link>
            </div>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-4">
            {(isLoggedIn ? appNavItems : publicNavItems).filter(item => !(item.to === '/login' && isLoggedIn)).map(({ to, icon: Icon, label }) => {
              // Add IDs for tour
              const getTourId = () => {
                if (to === '/dashboard') return 'tour-nav-dashboard';
                if (to === '/projects') return 'tour-nav-projects';
                if (to === '/schedule') return 'tour-nav-schedule';
                if (to === '/reports') return 'tour-nav-reports';
                return undefined;
              };
              
              return (
                <Link
                  key={to}
                  to={to}
                  id={getTourId()}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
                    location === to
                      ? 'bg-primary/10 text-primary border border-primary/20 shadow-sm'
                      : 'text-muted-foreground hover:text-foreground hover:bg-accent/50 hover:shadow-sm'
                  }`}
                >
                  <Icon className="inline-block w-4 h-4 mr-2" />
                  {label}
                </Link>
              );
            })}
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
