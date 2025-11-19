import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

// Custom Nivel Logo Component - Three Bars (Growth/Levels)
const NivelLogo = ({ className = "h-6 w-6" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
    {/* Bar 1: Foundation - Light/Grey */}
    <rect x="3" y="12" width="5" height="9" rx="1.5" className="fill-slate-400/80" />
    
    {/* Bar 2: Structure - Primary Blue */}
    <rect x="9.5" y="8" width="5" height="13" rx="1.5" className="fill-blue-500" />
    
    {/* Bar 3: Executive - Dark Navy */}
    <rect x="16" y="3" width="5" height="18" rx="1.5" className="fill-slate-900" />
  </svg>
);

export default function HomeNavigation() {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-slate-100 bg-white/80 backdrop-blur-xl supports-[backdrop-filter]:bg-white/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-20 items-center">
          <div className="flex items-center gap-10">
            <Link href="/">
              <a className="flex items-center gap-3 group">
                <div className="group-hover:scale-105 transition-transform duration-300">
                  <NivelLogo className="h-8 w-8" />
                </div>
                <span className="font-heading text-2xl font-bold text-slate-900 tracking-tight group-hover:text-blue-600 transition-colors">Nivel</span>
              </a>
            </Link>
            
            <div className="hidden md:flex items-center gap-8">
              <Link href="/dashboard">
                <a className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors">Dashboard</a>
              </Link>
              <Link href="/projects">
                <a className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors">Projects</a>
              </Link>
              <Link href="/reports">
                <a className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors">Reports</a>
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Link href="/login">
              <Button variant="ghost" size="sm" className="text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium">
                Sign In
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm" className="bg-slate-900 hover:bg-blue-600 text-white shadow-lg shadow-slate-200 hover:shadow-blue-100 transition-all duration-300 cursor-pointer font-semibold px-5">
                Get Started <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
}

