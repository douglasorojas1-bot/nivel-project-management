import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

// Option 1: Current Ascending Levels
const Logo1 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="12" y="42" width="14" height="12" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinejoin="round" opacity="0.85" />
    <rect x="25" y="32" width="14" height="22" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinejoin="round" opacity="0.9" />
    <rect x="38" y="22" width="14" height="32" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinejoin="round" opacity="0.95" />
    <line x1="10" y1="56" x2="54" y2="56" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
  </svg>
);

// Option 2: Stacked Horizontal Bars (Simple)
const Logo2 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="16" y="20" width="32" height="6" rx="1" stroke="currentColor" strokeWidth="2" fill="none" opacity="0.7" />
    <rect x="16" y="29" width="32" height="6" rx="1" stroke="currentColor" strokeWidth="2" fill="none" opacity="0.85" />
    <rect x="16" y="38" width="32" height="6" rx="1" stroke="currentColor" strokeWidth="2" fill="none" opacity="1" />
    <path d="M48 14 L52 10 L56 14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
    <line x1="52" y1="10" x2="52" y2="18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" opacity="0.9" />
  </svg>
);

// Option 3: Mountain Peak (Elevation)
const Logo3 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M8 54 L20 38 L32 10 L44 26 L56 54 Z" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinejoin="round" opacity="0.9" />
    <path d="M20 38 L32 22 L44 38" stroke="currentColor" strokeWidth="2" fill="none" strokeLinejoin="round" opacity="0.6" />
    <line x1="8" y1="56" x2="56" y2="56" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
  </svg>
);

// Option 4: Staircase Steps
const Logo4 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M10 54 L10 44 L22 44 L22 34 L34 34 L34 24 L46 24 L46 14 L56 14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.9" />
    <line x1="8" y1="56" x2="56" y2="56" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
    <circle cx="56" cy="14" r="3" fill="currentColor" opacity="0.9" />
  </svg>
);

// Option 5: Layered Circles (Levels)
const Logo5 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="22" stroke="currentColor" strokeWidth="2" opacity="0.5" />
    <circle cx="32" cy="32" r="15" stroke="currentColor" strokeWidth="2.5" opacity="0.75" />
    <circle cx="32" cy="32" r="8" stroke="currentColor" strokeWidth="3" opacity="1" />
    <line x1="32" y1="10" x2="32" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
  </svg>
);

// Option 6: Upward Arrow Chart
const Logo6 = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M10 50 L10 40 L20 40 L20 30 L30 30 L30 20 L40 20 L40 15 L50 15" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
    <path d="M44 12 L50 6 L56 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <line x1="50" y1="6" x2="50" y2="15" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    <line x1="8" y1="56" x2="56" y2="56" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
  </svg>
);

export default function LogoShowcase() {
  const logos = [
    { id: 1, name: "Ascending Levels (Current)", component: Logo1, description: "Three rising bars showing progression" },
    { id: 2, name: "Stacked Bars", component: Logo2, description: "Horizontal layers with upward arrow" },
    { id: 3, name: "Mountain Peak", component: Logo3, description: "Mountain symbolizing elevation" },
    { id: 4, name: "Staircase", component: Logo4, description: "Steps showing upward movement" },
    { id: 5, name: "Layered Circles", component: Logo5, description: "Concentric circles representing levels" },
    { id: 6, name: "Growth Chart", component: Logo6, description: "Performance chart with arrow" },
  ];

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <Link href="/">
            <Button variant="outline" className="mb-4">← Back to Home</Button>
          </Link>
          <h1 className="text-4xl font-bold text-foreground mb-2">Nivel Logo Options</h1>
          <p className="text-muted-foreground">Choose your favorite logo design for Nivel</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {logos.map(({ id, name, component: LogoComponent, description }) => (
            <Card key={id} className="p-6 hover:shadow-lg transition-shadow">
              <div className="flex flex-col items-center">
                <div className="bg-primary/5 rounded-lg p-8 mb-4 w-full flex items-center justify-center">
                  <LogoComponent className="h-24 w-24 text-primary" />
                </div>
                <h3 className="text-lg font-semibold text-foreground mb-2 text-center">
                  Option {id}: {name}
                </h3>
                <p className="text-sm text-muted-foreground text-center mb-4">
                  {description}
                </p>
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <LogoComponent className="h-8 w-8 text-primary" />
                  <span className="font-bold text-foreground">Nivel</span>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="mt-12 p-6 bg-card rounded-lg border">
          <h2 className="text-xl font-semibold mb-4">Preview in Context</h2>
          <div className="space-y-6">
            {logos.map(({ id, component: LogoComponent, name }) => (
              <div key={id} className="flex items-center gap-4 p-4 bg-background rounded-md">
                <LogoComponent className="h-12 w-12 text-primary flex-shrink-0" />
                <div>
                  <span className="text-xl font-bold text-foreground">Nivel</span>
                  <p className="text-xs text-muted-foreground">Option {id}: {name}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
