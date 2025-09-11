import { Link, useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { UserProfileDropdown } from '@/components/user-profile-dropdown';
import { useUser } from '@/contexts/user-context';
import astrolabeIcon from '@assets/astrolabe-modern-final.png';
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

export default function Navigation() {
  const [location] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isLoggedIn } = useUser();

  return (
    <nav className="fixed top-0 left-0 right-0 bg-card shadow-medium border-b border-border backdrop-blur-sm z-50">
      <div className="mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <div className="flex-shrink-0 flex items-center space-x-4">
              <Link to="/" className="flex items-center" data-testid="link-logo-home">
                <img 
                  src={astrolabeIcon}
                  alt="Astrolabe Logo" 
                  className="h-16 w-16 sm:h-16 sm:w-16 md:h-20 md:w-20 lg:h-24 lg:w-24 object-contain filter contrast-125 saturate-110 drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)] dark:contrast-125 dark:saturate-125 dark:drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]"
                  data-testid="img-logo"
                />
              </Link>
              <span className="text-xl font-bold text-foreground">Astrolabe</span>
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
