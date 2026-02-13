import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import NivelLogo from "@/components/nivel-logo";
import { useUser } from "@/contexts/user-context";
import { ArrowUpRight } from "lucide-react";

export default function HomeNavigation() {
  const { isLoggedIn } = useUser();

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-slate-100 bg-white/80 backdrop-blur-xl supports-[backdrop-filter]:bg-white/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-20 items-center">
          <div className="flex items-center gap-10">
            <Link href="/" className="flex items-center gap-3 group" data-testid="link-home">
              <div className="group-hover:scale-105 transition-transform duration-300">
                <NivelLogo className="h-8 w-8" />
              </div>
              <span className="font-heading text-2xl font-bold text-slate-900 tracking-tight group-hover:text-blue-600 transition-colors">Nivel</span>
            </Link>
          </div>

          <div className="flex items-center gap-4">
            {isLoggedIn ? (
              <Link href="/dashboard">
                <Button
                  size="sm"
                  className="group bg-gradient-to-r from-slate-900 to-slate-700 hover:from-blue-700 hover:to-indigo-600 text-white border border-slate-700/40 shadow-lg shadow-slate-300/70 hover:shadow-blue-200 transition-all duration-300 cursor-pointer font-semibold px-5 rounded-full"
                  data-testid="button-open-app"
                >
                  <span>Open App</span>
                  <ArrowUpRight className="ml-1 h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium"
                    data-testid="button-signin"
                  >
                    Sign In
                  </Button>
                </Link>
                <Link href="/register">
                  <Button
                    size="sm"
                    className="bg-slate-900 hover:bg-blue-600 text-white shadow-lg shadow-slate-200 hover:shadow-blue-100 transition-all duration-300 cursor-pointer font-semibold px-5"
                    data-testid="button-signup"
                  >
                    Sign Up
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
