import { Link, useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { UserProfileDropdown } from '@/components/user-profile-dropdown';
import { useUser } from '@/contexts/user-context';
// Custom Astrolabe SVG Icon Component
const AstrolabeIcon = ({ className }: { className?: string }) => (
  <svg 
    viewBox="0 0 100 100" 
    className={className}
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2"
  >
    {/* Outer ring */}
    <circle cx="50" cy="50" r="45" />
    {/* Inner rings */}
    <circle cx="50" cy="50" r="35" />
    <circle cx="50" cy="50" r="25" />
    <circle cx="50" cy="50" r="15" />
    {/* Center dot */}
    <circle cx="50" cy="50" r="3" fill="currentColor" />
    {/* Cross lines */}
    <line x1="50" y1="5" x2="50" y2="95" />
    <line x1="5" y1="50" x2="95" y2="50" />
    {/* Diagonal cross lines */}
    <line x1="15" y1="15" x2="85" y2="85" />
    <line x1="85" y1="15" x2="15" y2="85" />
    {/* Outer notches/markers */}
    <line x1="50" y1="0" x2="50" y2="10" strokeWidth="3" />
    <line x1="100" y1="50" x2="90" y2="50" strokeWidth="3" />
    <line x1="50" y1="100" x2="50" y2="90" strokeWidth="3" />
    <line x1="0" y1="50" x2="10" y2="50" strokeWidth="3" />
    {/* Small measuring marks */}
    <circle cx="50" cy="20" r="1" fill="currentColor" />
    <circle cx="80" cy="50" r="1" fill="currentColor" />
    <circle cx="50" cy="80" r="1" fill="currentColor" />
    <circle cx="20" cy="50" r="1" fill="currentColor" />
  </svg>
);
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
            <div className="flex-shrink-0 flex items-center space-x-3">
              <img 
                src={`${logoPath}?v=${Date.now()}`}
                alt="Astrolabe Logo" 
                className="h-24 w-24 object-contain bg-white rounded-lg p-2 border border-gray-200 shadow-sm"
                style={{ filter: 'contrast(2) brightness(0.7)' }}
              />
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
