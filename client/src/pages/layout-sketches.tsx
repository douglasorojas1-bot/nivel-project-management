import Navigation from '@/components/navigation';
import { Button } from '@/components/ui/button';

export default function LayoutSketches() {
  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b">
        <div className="mx-12 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <h1 className="text-xl font-semibold">Sketches</h1>
            <Navigation />
          </div>
          <Button variant="outline" size="sm">Action</Button>
        </div>
      </header>

      <main className="mx-12 py-10 space-y-16">
        {/* Sketch A: Minimal cards, strong sections */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Sketch A — Minimal Cards</h2>
            <div className="text-xs text-muted-foreground">Executive Overview • Cash Flow • Performance Intelligence</div>
          </div>
          <div className="space-y-8">
            <div className="rounded-lg border bg-card p-6">
              <div className="mb-3 text-sm font-medium text-muted-foreground">Executive Overview</div>
              <div className="grid grid-cols-4 gap-4">
                <div className="rounded-md border-dashed border p-8 text-center text-xs text-muted-foreground">KPI Tile</div>
                <div className="rounded-md border-dashed border p-8 text-center text-xs text-muted-foreground">KPI Tile</div>
                <div className="rounded-md border-dashed border p-8 text-center text-xs text-muted-foreground">KPI Tile</div>
                <div className="rounded-md border-dashed border p-8 text-center text-xs text-muted-foreground">KPI Tile</div>
              </div>
            </div>
            <div className="rounded-lg border bg-card p-6">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-sm font-medium text-muted-foreground">Cash Flow</div>
                <div className="text-xs text-muted-foreground">Controls live in header</div>
              </div>
              <div className="h-40 rounded-md border-dashed border" />
            </div>
            <div className="rounded-lg border bg-card p-6">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-sm font-medium text-muted-foreground">Performance Intelligence</div>
                <div className="inline-flex gap-2 text-xs text-muted-foreground">
                  <span>Pills: Overview</span>
                  <span>Trends</span>
                  <span>Forecasting</span>
                  <span>Cost Projections</span>
                </div>
              </div>
              <div className="h-40 rounded-md border-dashed border mb-4" />
              <div className="h-40 rounded-md border-dashed border" />
            </div>
          </div>
        </section>

        {/* Sketch B: Single canvas, grouped blocks (Cash Flow under Performance Intelligence with button) */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Sketch B — Single Canvas</h2>
            <div className="text-xs text-muted-foreground">One container • Frameless blocks • Slim dividers</div>
          </div>
          <div className="rounded-lg bg-card/50 p-6 space-y-8">
            <div>
              <div className="text-sm font-medium">Executive Overview</div>
              <div className="mt-3 grid grid-cols-4 gap-4">
                <div className="h-16 rounded-md border-dashed border" />
                <div className="h-16 rounded-md border-dashed border" />
                <div className="h-16 rounded-md border-dashed border" />
                <div className="h-16 rounded-md border-dashed border" />
              </div>
            </div>
            <div>
              <div className="mb-2 text-sm font-medium">Performance Intelligence</div>
              <div className="mb-3 inline-flex gap-3 text-xs">
                <span className="rounded-full border px-3 py-1">Overview</span>
                <span className="rounded-full border px-3 py-1">Trends</span>
                <span className="rounded-full border px-3 py-1">Forecasting</span>
                <span className="rounded-full border px-3 py-1">Cost</span>
                <span className="rounded-full border px-3 py-1 bg-background">Cash Flow</span>
                <span className="rounded-full border px-3 py-1">+ Add Button</span>
              </div>
              {/* PI content area */}
              <div className="h-40 rounded-md border-dashed border mb-4">
                <div className="p-2 text-xs text-muted-foreground">PI Overview Content</div>
              </div>
              {/* Cash Flow panel placed under PI */}
              <div className="h-40 rounded-md border-dashed border">
                <div className="p-2 text-xs text-muted-foreground">Cash Flow (inside PI) • Secondary Action Button on header</div>
              </div>
            </div>
          </div>
        </section>

        {/* Sketch C: Merged Cash Flow into Performance Intelligence */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Sketch C — Merged Analytics</h2>
            <div className="text-xs text-muted-foreground">One section • Tabs: Overview, Cash Flow, Trends, Forecasting, Cost</div>
          </div>
          <div className="rounded-lg border bg-card p-6 space-y-6">
            {/* Section header with actions */}
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium text-muted-foreground">Performance Intelligence</div>
              <div className="inline-flex gap-2">
                <div className="text-xs text-muted-foreground rounded-full border px-3 py-1">Export</div>
                <div className="text-xs text-muted-foreground rounded-full border px-3 py-1">Filters</div>
              </div>
            </div>

            {/* Pills including Cash Flow */}
            <div className="inline-flex flex-wrap gap-2 text-xs">
              <span className="rounded-full border px-3 py-1 bg-background">Overview</span>
              <span className="rounded-full border px-3 py-1">Cash Flow</span>
              <span className="rounded-full border px-3 py-1">Trends</span>
              <span className="rounded-full border px-3 py-1">Forecasting</span>
              <span className="rounded-full border px-3 py-1">Cost Projections</span>
            </div>

            {/* Overview: top summary row with Cash Flow summary widgets */}
            <div className="grid grid-cols-4 gap-4">
              <div className="h-14 rounded-md border border-dashed" />
              <div className="h-14 rounded-md border border-dashed" />
              <div className="h-14 rounded-md border border-dashed" />
              <div className="h-14 rounded-md border border-dashed" />
            </div>

            {/* Stacked charts inside merged section */}
            <div className="grid grid-cols-1 gap-6">
              {/* Cash Flow chart (now inside PI) */}
              <div className="h-44 rounded-md border-dashed border">
                <div className="p-2 text-xs text-muted-foreground">Cash Flow Forecast (inside PI)</div>
              </div>
              {/* Another analytics chart */}
              <div className="h-44 rounded-md border-dashed border">
                <div className="p-2 text-xs text-muted-foreground">Trends / Forecasting</div>
              </div>
              {/* Cost projections placeholder */}
              <div className="h-44 rounded-md border-dashed border">
                <div className="p-2 text-xs text-muted-foreground">Cost Projections</div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}


