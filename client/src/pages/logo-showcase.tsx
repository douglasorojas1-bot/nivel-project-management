import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

// Option 1: Minimal Letter N with Level Lines
const Logo1 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M18 48 L18 16 L28 38 L28 16" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    <line x1="35" y1="28" x2="46" y2="28" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <line x1="35" y1="36" x2="46" y2="36" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <line x1="35" y1="44" x2="46" y2="44" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
  </svg>
);

// Option 2: Three Ascending Bars (Refined)
const Logo2 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="14" y="40" width="10" height="14" rx="1.5" fill="currentColor" opacity="0.4"/>
    <rect x="27" y="30" width="10" height="24" rx="1.5" fill="currentColor" opacity="0.7"/>
    <rect x="40" y="20" width="10" height="34" rx="1.5" fill="currentColor"/>
  </svg>
);

// Option 3: Geometric Mountain with Dot
const Logo3 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 50 L26 26 L32 16 L38 26 L52 50 Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="miter" strokeLinecap="round" fill="none"/>
    <circle cx="32" cy="16" r="2.5" fill="currentColor"/>
  </svg>
);

// Option 4: Layered Horizon Lines
const Logo4 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 44 Q32 40 52 44" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity="0.3"/>
    <path d="M12 32 Q32 26 52 32" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity="0.6"/>
    <path d="M12 20 Q32 14 52 20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
  </svg>
);

// Option 5: Single Upward Chevron
const Logo5 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M16 40 L32 16 L48 40" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M22 40 L32 24 L42 40" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity="0.4"/>
  </svg>
);

// Option 6: Geometric Staircase (Clean)
const Logo6 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M14 48 L14 40 L22 40 L22 32 L30 32 L30 24 L38 24 L38 16 L46 16" stroke="currentColor" strokeWidth="3" strokeLinecap="square" strokeLinejoin="miter"/>
    <circle cx="46" cy="16" r="3" fill="currentColor"/>
  </svg>
);

export default function LogoShowcase() {
  const logos = [
    { id: 1, name: "N + Levels", component: Logo1, description: "Letter N with level indicators - combines brand with meaning" },
    { id: 2, name: "Ascending Bars", component: Logo2, description: "Three rising bars - clean, minimal progression" },
    { id: 3, name: "Summit", component: Logo3, description: "Geometric peak - reaching the highest level" },
    { id: 4, name: "Horizon", component: Logo4, description: "Layered curves - multiple levels of intelligence" },
    { id: 5, name: "Apex", component: Logo5, description: "Upward chevron - elevation and growth" },
    { id: 6, name: "Ascent", component: Logo6, description: "Geometric staircase - step-by-step elevation" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-8 py-12">
        <div className="mb-12">
          <Link href="/">
            <Button variant="ghost" className="mb-6 -ml-3">← Back</Button>
          </Link>
          <h1 className="text-5xl font-bold text-foreground mb-3 tracking-tight">Nivel Logos</h1>
          <p className="text-lg text-muted-foreground">Select your preferred mark</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
          {logos.map(({ id, name, component: LogoComponent, description }) => (
            <Card key={id} className="p-0 overflow-hidden hover:shadow-xl transition-all duration-300 border-0 ring-1 ring-border hover:ring-primary/20">
              <div className="flex flex-col">
                <div className="bg-muted/30 p-12 flex items-center justify-center aspect-square">
                  <LogoComponent className="h-28 w-28 text-foreground" />
                </div>
                <div className="p-6 bg-card">
                  <div className="flex items-center gap-3 mb-3">
                    <LogoComponent className="h-7 w-7 text-foreground flex-shrink-0" />
                    <span className="text-xl font-semibold text-foreground">Nivel</span>
                  </div>
                  <h3 className="text-sm font-medium text-foreground/60 mb-1.5 uppercase tracking-wide">
                    {name}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {description}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <Card className="border-0 ring-1 ring-border bg-muted/20">
          <div className="p-8">
            <h2 className="text-2xl font-semibold mb-6 text-foreground">Navigation Preview</h2>
            <div className="space-y-3">
              {logos.map(({ id, component: LogoComponent, name }) => (
                <div key={id} className="flex items-center gap-4 p-5 bg-background rounded-lg ring-1 ring-border/50">
                  <LogoComponent className="h-10 w-10 text-primary flex-shrink-0" />
                  <div className="flex-1">
                    <span className="text-xl font-semibold text-foreground">Nivel</span>
                    <p className="text-xs text-muted-foreground mt-0.5">{name}</p>
                  </div>
                  <div className="text-xs text-muted-foreground font-mono">Option {id}</div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
