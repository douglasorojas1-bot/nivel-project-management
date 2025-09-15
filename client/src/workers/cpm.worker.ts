/// <reference lib="webworker" />
import { calculateCPM } from '@/lib/cpm-calculations'

self.onmessage = (e: MessageEvent) => {
  try {
    const { tasks } = e.data || {}
    const result = calculateCPM(tasks || [])
    ;(self as any).postMessage({ ok: true, result })
  } catch (e: any) {
    ;(self as any).postMessage({ ok: false, error: e?.message || 'CPM worker error' })
  }
}

