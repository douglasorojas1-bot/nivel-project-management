// DEV/DEMO PAGE ONLY:
// Uses intentionally static/mock metrics for executive UI exploration.
import { Link } from "wouter";
import Navigation from "@/components/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const infoPills = ["7d", "14d", "30d", "What-If", "Blame Shield", "Exec Inbox"];

const benchmarkRows = [
  { metric: "SPI", current: "1.34", target: "> 0.95", status: "OK" },
  { metric: "CPI", current: "1.00", target: "≥ 1.00", status: "OK" },
  { metric: "Blocked Ratio", current: "100%", target: "≤ 20%", status: "Constrained" },
  { metric: "Health Score", current: "80", target: "≥ 80", status: "Favorable" },
];

const subcontractorRows = [
  { trade: "Demo", sub: "Metro Demo Inc", spi: "0.92", cpi: "0.95" },
  { trade: "Structural", sub: "Gotham Steel LLC", spi: "0.86", cpi: "0.89" },
  { trade: "MEP", sub: "Brooklyn MEP Co", spi: "0.97", cpi: "1.03" },
];

const readinessBuckets = [
  { title: "Ready", count: 0, items: [], subtitle: "No activities in this bucket." },
  {
    title: "At Risk",
    count: 2,
    items: [
      {
        name: "Demolition",
        dates: "2025-11-15 → 2025-11-25 · 10 days",
        budget: "$45,000.00",
        tags: ["Permits", "Submittals", "Crew", "Materials", "Access"],
        missing: "Permits, Submittals, Materials, Access",
      },
      {
        name: "Structural Work",
        dates: "2025-11-23 → 2025-12-18 · 25 days",
        budget: "$125,000.00",
        tags: ["Permits", "Submittals", "Crew", "Materials", "Access"],
        missing: "Permits, Submittals, Crew, Materials, Access",
      },
    ],
  },
  {
    title: "Blocked",
    count: 1,
    items: [
      {
        name: "Permits & Planning",
        dates: "2025-11-06 → 2025-11-16 · 10 days",
        budget: "$15,000.00",
        tags: ["Permits", "Submittals", "Crew", "Materials", "Access"],
        missing: "Crew, Materials, Access",
      },
    ],
  },
];

export default function DashboardExecMock() {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/">
              <h1 className="text-2xl font-semibold text-slate-800">Nivel</h1>
            </Link>
            <Navigation />
          </div>
          <Badge variant="outline" className="rounded-full border-slate-200 text-xs text-slate-600 bg-slate-100">
            Exec Mock
          </Badge>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 space-y-8">
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div>
            <h2 className="text-2xl font-semibold text-slate-900">Brooklyn Heights Renovation</h2>
            <p className="text-sm text-slate-500">Brooklyn, NY · 70-day window</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {infoPills.map((pill, index) => (
              <button
                key={pill}
                className={`px-4 py-2 rounded-full text-sm font-medium border ${index === 1 ? "bg-slate-900 text-white border-slate-900" : "border-slate-200 text-slate-600"}`}
              >
                {pill}
              </button>
            ))}
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Card className="rounded-2xl border-slate-200 shadow-sm">
            <CardHeader>
              <CardDescription className="uppercase text-xs tracking-wide text-slate-500">Health Score · Monday Morning</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-4xl font-semibold text-slate-900">80</p>
                  <p className="text-sm text-slate-400">/ 100</p>
                </div>
                <Badge className="bg-amber-100 text-amber-700 rounded-full">Watchlist</Badge>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-slate-200 shadow-sm">
            <CardHeader>
              <CardDescription className="uppercase text-xs tracking-wide text-slate-500">Daily Dollar Meter</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1">
              <p className="text-3xl font-semibold text-slate-900">$5,650.00</p>
              <p className="text-sm text-slate-500">Burned (Δ vs yesterday)</p>
              <p className="text-emerald-500 text-sm font-semibold">Earned · Burned (today) +$0.00</p>
              <p className="text-xs text-slate-400">Budget runway: 134 days</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-slate-200 shadow-sm">
            <CardHeader>
              <CardDescription className="uppercase text-xs tracking-wide text-slate-500">Schedule Status</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold text-slate-900">1.34</p>
              <p className="text-sm text-slate-500">SV: +$28,415.42</p>
              <p className="text-xs text-slate-400">Schedule holding; monitor critical path.</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-slate-200 shadow-sm">
            <CardHeader>
              <CardDescription className="uppercase text-xs tracking-wide text-slate-500">Budget Status</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold text-slate-900">1.00 CPI</p>
              <p className="text-sm text-slate-500">BAC vs EAC: $875,000 → $875,000</p>
              <p className="text-xs text-slate-400">Cost efficiency OK.</p>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-4 lg:grid-cols-3">
          <Card className="rounded-2xl border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg text-slate-800">EV Snapshot</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-600 space-y-2">
              <div className="flex justify-between"><span>BAC</span><span className="font-semibold text-slate-900">$875,000.00</span></div>
              <div className="flex justify-between"><span>AC (to date)</span><span className="font-semibold text-slate-900">$113,000.00</span></div>
              <div className="flex justify-between"><span>PV</span><span className="font-semibold text-slate-900">$84,584.58</span></div>
              <div className="flex justify-between"><span>EV</span><span className="font-semibold text-slate-900">$113,000.00</span></div>
              <p className="text-xs text-slate-500">Quick read: you are ahead on earned value relative to plan.</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg text-slate-800">PV vs AC</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm text-slate-600">
                <span>Planned (PV)</span>
                <span className="font-semibold text-slate-900">$84,584.58</span>
              </div>
              <div className="flex justify-between text-sm text-slate-600">
                <span>Actual Cost (AC)</span>
                <span className="font-semibold text-slate-900">$113,000.00</span>
              </div>
              <div className="h-2 bg-slate-200 rounded-full">
                <div className="h-full bg-slate-900 rounded-full" style={{ width: "80%" }} />
              </div>
              <p className="text-xs text-rose-500">Spending faster than planned; check scope / COs.</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg text-slate-800">Change Order Impact</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-600">
              <div className="flex justify-between">
                <span>Pending COs</span>
                <span className="font-semibold text-slate-900">$62,000.00</span>
              </div>
              <div className="flex justify-between">
                <span>BAC → BAC'</span>
                <span className="font-semibold text-slate-900">$875,000 → $937,000</span>
              </div>
              <div className="flex justify-between">
                <span>EAC → EAC'</span>
                <span className="font-semibold text-slate-900">$875,000 → $937,000</span>
              </div>
              <p className="text-xs text-slate-500">Pending COs will push forecast even higher if CPI does not recover.</p>
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-4 lg:grid-cols-3">
          <Card className="rounded-2xl border-slate-200 shadow-sm bg-rose-50">
            <CardHeader>
              <CardTitle className="text-lg text-rose-600">Red Alerts</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-rose-500">No red alerts. Maintain current plan.</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg text-slate-800">Benchmarks</CardTitle>
            </CardHeader>
            <CardContent className="overflow-hidden rounded-xl border border-slate-100">
              <table className="w-full text-sm text-slate-600">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
                  <tr>
                    <th className="px-3 py-2 text-left">Metric</th>
                    <th className="px-3 py-2">Current</th>
                    <th className="px-3 py-2">Target</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {benchmarkRows.map((row) => (
                    <tr key={row.metric} className="border-t border-slate-100">
                      <td className="px-3 py-2 text-left font-medium text-slate-700">{row.metric}</td>
                      <td className="px-3 py-2 text-center">{row.current}</td>
                      <td className="px-3 py-2 text-center">{row.target}</td>
                      <td className="px-3 py-2 text-center">
                        <Badge className={`${row.status === "Constrained" ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"} rounded-full`}>
                          {row.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg text-slate-800">Subcontractor Scorecard</CardTitle>
            </CardHeader>
            <CardContent className="overflow-hidden rounded-xl border border-slate-100">
              <table className="w-full text-sm text-slate-600">
                <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wide">
                  <tr>
                    <th className="px-3 py-2 text-left">Trade</th>
                    <th className="px-3 py-2">Sub</th>
                    <th className="px-3 py-2">SPI</th>
                    <th className="px-3 py-2">CPI</th>
                  </tr>
                </thead>
                <tbody>
                  {subcontractorRows.map((row) => (
                    <tr key={row.trade} className="border-t border-slate-100">
                      <td className="px-3 py-2 text-left font-medium text-slate-700">{row.trade}</td>
                      <td className="px-3 py-2 text-center">{row.sub}</td>
                      <td className="px-3 py-2 text-center">{row.spi}</td>
                      <td className="px-3 py-2 text-center">{row.cpi}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-800">Readiness Board</h3>
              <p className="text-sm text-slate-500">3 activities in the next 14 days.</p>
            </div>
            <div className="flex flex-wrap gap-3 text-sm">
              <Badge className="bg-emerald-100 text-emerald-700 rounded-full">Ready: 0</Badge>
              <Badge className="bg-amber-100 text-amber-700 rounded-full">At Risk: 2</Badge>
              <Badge className="bg-rose-100 text-rose-600 rounded-full">Blocked: 1</Badge>
              <span className="text-slate-500">Top blocker: Materials</span>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {readinessBuckets.map((bucket) => (
              <div key={bucket.title} className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-white">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-700">{bucket.title} ({bucket.count})</p>
                  <Button variant="ghost" className="text-slate-400 h-auto p-0 text-sm">{bucket.items.length ? "Edit" : ""}</Button>
                </div>
                {bucket.items.length === 0 ? (
                  <p className="text-sm text-slate-400">{bucket.subtitle}</p>
                ) : (
                  bucket.items.map((item) => (
                    <div key={item.name} className="rounded-xl border border-slate-100 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-slate-800">{item.name}</p>
                          <p className="text-xs text-slate-500">{item.dates}</p>
                        </div>
                        <Button variant="ghost" className="text-slate-400 h-auto p-0 text-xs">Edit</Button>
                      </div>
                      <p className="text-xs text-slate-500">Budget: {item.budget}</p>
                      <div className="flex flex-wrap gap-2">
                        {item.tags.map((tag) => (
                          <Badge key={tag} className="bg-slate-100 text-slate-600 rounded-full text-xs">{tag}</Badge>
                        ))}
                      </div>
                      <p className="text-xs text-rose-500">Missing: {item.missing}</p>
                    </div>
                  ))
                )}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between text-xs text-slate-500">
            <p>Click chips to toggle readiness. Blocked ratio feeds directly into the health score.</p>
            <Button variant="outline" className="rounded-full text-sm">+ Add activity</Button>
          </div>
        </section>
      </main>
    </div>
  );
}

