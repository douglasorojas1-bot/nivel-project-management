"use client"

import React from "react"
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

export function EvmLiveChart() {
  const base = [
    { month: "Jan", pv: 80, ac: 65, ev: 70 },
    { month: "Feb", pv: 120, ac: 105, ev: 110 },
    { month: "Mar", pv: 160, ac: 150, ev: 155 },
    { month: "Apr", pv: 200, ac: 195, ev: 205 },
    { month: "May", pv: 240, ac: 230, ev: 235 },
    { month: "Jun", pv: 280, ac: 270, ev: 290 },
  ]
  const [data, setData] = React.useState(base)

  React.useEffect(() => {
    const id = setInterval(() => {
      setData((prev) => {
        // Slightly vary the last 2 points to simulate live updates
        const next = prev.map((d) => ({ ...d }))
        const n = next.length
        for (let i of [n - 2, n - 1]) {
          if (i < 0) continue
          const jitter = (v: number, max = 6) => v + (Math.random() * max - max / 2)
          next[i].pv = Math.max(0, jitter(next[i].pv, 4))
          next[i].ac = Math.max(0, jitter(next[i].ac, 5))
          next[i].ev = Math.max(0, jitter(next[i].ev, 5))
        }
        return next
      })
    }, 1500)
    return () => clearInterval(id)
  }, [])

  const config = {
    pv: { label: "PV", color: "#c7d2fe" },
    ac: { label: "AC", color: "#bae6fd" },
    ev: { label: "EV", color: "#2563eb" },
  } satisfies ChartConfig

  return (
    <ChartContainer className="w-full h-full" config={config}>
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 16, right: 16, bottom: 8, left: 0 }}>
          <defs>
            <linearGradient id="ev-line" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
          <YAxis tickLine={false} axisLine={false} tickMargin={8} width={40} />
          <ChartTooltip cursor={{ stroke: "#94a3b8", strokeDasharray: 4 }} content={<ChartTooltipContent />} />
          <Bar dataKey="pv" fill="#c7d2fe" radius={[6, 6, 0, 0]} barSize={18} animationDuration={700} />
          <Bar dataKey="ac" fill="#bae6fd" radius={[6, 6, 0, 0]} barSize={18} animationDuration={800} />
          <Line type="monotone" dataKey="ev" stroke="url(#ev-line)" strokeWidth={3} dot={{ r: 3 }} isAnimationActive animationDuration={900} />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartContainer>
  )
}

export function ScheduleLiveChart() {
  // Simple Gantt-style via stacked bars (start offset + duration)
  const total = 100
  const [today, setToday] = React.useState(58)
  const data = [
    { task: "Design", start: 8, duration: 30 },
    { task: "Permits", start: 14, duration: 22 },
    { task: "Foundation", start: 30, duration: 26 },
    { task: "Framing", start: 50, duration: 28 },
  ]

  React.useEffect(() => {
    const id = setInterval(() => {
      setToday((t) => (t >= 75 ? 45 : t + 3))
    }, 1200)
    return () => clearInterval(id)
  }, [])

  const config = {
    duration: { label: "Activity", color: "#60a5fa" },
  } satisfies ChartConfig

  return (
    <ChartContainer className="w-full h-full" config={config}>
      <ResponsiveContainer>
        {/* Use a ComposedChart to allow ReferenceLine */}
        <ComposedChart layout="vertical" data={data} margin={{ top: 16, right: 16, bottom: 8, left: 80 }}>
          <defs>
            <linearGradient id="task-fill" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#93c5fd" />
              <stop offset="100%" stopColor="#3b82f6" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#eef2f7" />
          <XAxis type="number" domain={[0, total]} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="task" tickLine={false} axisLine={false} width={70} />
          <ChartTooltip cursor={{ fill: "rgba(148,163,184,0.08)" }} content={<ChartTooltipContent />} />
          {/* Invisible offset */}
          <Bar dataKey="start" stackId="t" fill="transparent" isAnimationActive={false} />
          {/* Visible duration */}
          <Bar dataKey="duration" stackId="t" fill="url(#task-fill)" radius={[4, 4, 4, 4]} barSize={16} animationDuration={800} />
          <ReferenceLine x={today} stroke="#ef4444" strokeDasharray="4 4" />
        </ComposedChart>
      </ResponsiveContainer>
    </ChartContainer>
  )
}
