import { Link, useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { UserProfileDropdown } from '@/components/user-profile-dropdown';
import { useUser } from '@/contexts/user-context';
import NivelLogo from '@/components/nivel-logo';
import {
  Home,
  Activity,
  FolderKanban,
  CalendarClock,
  LineChart,
  HelpCircle,
  Menu,
  X,
  MessageCircle,
} from 'lucide-react';
import { useState } from 'react';

const publicNavItems = [
  { to: '/', icon: Home, label: 'Home' },
];

const appNavItems = [
  { to: '/dashboard', icon: Activity, label: 'Dashboard' },
  { to: '/projects', icon: FolderKanban, label: 'Projects' },
  { to: '/schedule', icon: CalendarClock, label: 'Project Schedule' },
  { to: '/reports', icon: LineChart, label: 'Reports' },
  { to: '/help', icon: HelpCircle, label: 'Help & Support' },
];

function EarlyUserBanner() {
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem("nivel-early-banner-dismissed") === "1"; } catch { return false; }
  });

  if (dismissed) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[51] bg-amber-400 text-black shadow-sm">
      <div className="mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex items-center justify-between gap-3">
        <button
          onClick={() => window.dispatchEvent(new CustomEvent("open-support-compose"))}
          className="flex items-center gap-2 text-sm text-black/80 hover:text-black transition-colors"
        >
          <MessageCircle className="h-3.5 w-3.5 shrink-0" />
          <span>You're one of Nivel's first users — <span className="underline underline-offset-2 font-medium">share a thought</span></span>
        </button>
        <button
          onClick={() => {
            setDismissed(true);
            try { localStorage.setItem("nivel-early-banner-dismissed", "1"); } catch {}
          }}
          className="text-black/40 hover:text-black transition-colors shrink-0"
          aria-label="Dismiss banner"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export default function Navigation() {
  const [location] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isLoggedIn } = useUser();

  const bannerVisible = isLoggedIn && !(() => { try { return localStorage.getItem("nivel-early-banner-dismissed") === "1"; } catch { return false; } })();

  return (
    <>
    {isLoggedIn && <EarlyUserBanner />}
    <nav className={`fixed left-0 right-0 bg-[#1a2744] shadow-sm border-b border-[#1a2744] z-50 ${bannerVisible ? 'top-[36px]' : 'top-0'}`}>
      <div className="mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <div className="flex items-center">
            <div className="flex-shrink-0 flex items-center">
              <Link to="/" className="flex items-center hover:opacity-90 transition-opacity" data-testid="link-logo-home" aria-label="Home">
                <NivelLogo className="h-10 w-10 flex-shrink-0" data-testid="icon-logo" />
                <span className="text-xl font-bold text-white ml-3">Nivel</span>
              </Link>
            </div>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-4">
            {(isLoggedIn ? appNavItems : publicNavItems).filter(item => !(item.to === '/login' && isLoggedIn)).map(({ to, icon: Icon, label }) => {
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
                      ? 'bg-white/15 text-white border border-white/20 shadow-sm'
                      : 'text-white/70 hover:text-white hover:bg-white/10 hover:shadow-sm'
                  }`}
                >
                  <Icon className="inline-block w-4 h-4 mr-2 stroke-[2.3]" />
                  {label}
                </Link>
              );
            })}
            {isLoggedIn && user && (
              <UserProfileDropdown user={user} />
            )}
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center space-x-2">
            {isLoggedIn && user && (
              <UserProfileDropdown user={user} />
            )}
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-white/10"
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
          <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3 bg-[#1a2744] border-t border-white/10">
            {(isLoggedIn ? appNavItems : publicNavItems).filter(item => !(item.to === '/login' && isLoggedIn)).map(({ to, icon: Icon, label }) => (
              <Link
                key={to}
                to={to}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-4 py-2 rounded-md text-base font-medium transition-all duration-200 ${
                  location === to
                    ? 'bg-white/15 text-white border border-white/20 shadow-sm'
                    : 'text-white/70 hover:text-white hover:bg-white/10 hover:shadow-sm'
                }`}
              >
                <Icon className="inline-block w-4 h-4 mr-3 stroke-[2.3]" />
                {label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </nav>
    </>
  );
}
