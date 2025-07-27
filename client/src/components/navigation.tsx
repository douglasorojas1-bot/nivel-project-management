import { Link, useLocation } from 'wouter';
import { 
  LayoutDashboard, 
  FolderKanban, 
  Calendar, 
  BarChart3, 
  Settings
} from 'lucide-react';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/projects', icon: FolderKanban, label: 'Projects' },
  { to: '/schedule', icon: Calendar, label: 'Schedule' },
  { to: '/reports', icon: BarChart3, label: 'Reports' },
  { to: '/permissions', icon: Settings, label: 'Permissions' },
];

export default function Navigation() {
  const [location] = useLocation();

  return (
    <nav className="flex items-center space-x-4">
      {navItems.map(({ to, icon: Icon, label }) => (
        <Link
          key={to}
          to={to}
          className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
            location === to
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground hover:bg-accent'
          }`}
        >
          <Icon className="inline-block w-4 h-4 mr-2" />
          {label}
        </Link>
      ))}
    </nav>
  );
}