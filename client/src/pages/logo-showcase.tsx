import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

// Option 1: Letter N - Geometric Precision
const Logo1 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 48 L20 16 L44 48 L44 16" stroke="currentColor" strokeWidth="4.5" strokeLinecap="square" strokeLinejoin="miter"/>
  </svg>
);

// Option 2: Ascending Bars - Apple Design (SELECTED)
const Logo2 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="15" y="42" width="9" height="12" rx="1.5" fill="currentColor" opacity="0.40"/>
    <rect x="27.5" y="32" width="9" height="22" rx="1.5" fill="currentColor" opacity="0.70"/>
    <rect x="40" y="22" width="9" height="32" rx="1.5" fill="currentColor" opacity="1"/>
  </svg>
);

// Option 3: Stacked Layers - Architectural
const Logo3 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="16" y="42" width="32" height="4" rx="2" fill="currentColor" opacity="0.35"/>
    <rect x="16" y="33" width="32" height="4" rx="2" fill="currentColor" opacity="0.65"/>
    <rect x="16" y="24" width="32" height="4" rx="2" fill="currentColor"/>
  </svg>
);

// Option 4: Rising Triangle - Perfect Geometry
const Logo4 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M32 14 L52 50 L12 50 Z" fill="currentColor" opacity="0.15"/>
    <path d="M32 14 L52 50 L12 50 Z" stroke="currentColor" strokeWidth="3" strokeLinejoin="miter"/>
  </svg>
);

// Option 5: Elevation Ring - Concentric Growth
const Logo5 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="20" stroke="currentColor" strokeWidth="3"/>
    <circle cx="32" cy="32" r="12" stroke="currentColor" strokeWidth="3"/>
    <circle cx="32" cy="32" r="4" fill="currentColor"/>
  </svg>
);

// Option 6: Vertical Ascent - Bold Statement
const Logo6 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M32 48 L32 16" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/>
    <path d="M24 24 L32 16 L40 24" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

export default function LogoShowcase() {
  const logos = [
    { id: 1, name: "Monogram", component: Logo1, description: "Bold letter N in perfect geometric form - timeless and unmistakable" },
    { id: 2, name: "Ascending Bars", component: Logo2, description: "Three rising bars - clean, minimal progression" },
    { id: 3, name: "Strata", component: Logo3, description: "Architectural layers - enterprise structure and foundation" },
    { id: 4, name: "Peak", component: Logo4, description: "Pure triangle - reaching the apex with elegant simplicity" },
    { id: 5, name: "Rings", component: Logo5, description: "Concentric circles - expanding levels of intelligence from core" },
    { id: 6, name: "Elevate", component: Logo6, description: "Upward arrow - direct and powerful elevation symbol" },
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
