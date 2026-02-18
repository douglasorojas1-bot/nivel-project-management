/// <reference lib="webworker" />
import { calculateCPM } from '@/lib/cpm-calculations'

self.onmessage = (e: MessageEvent) => {
  try {
    const { tasks, options } = e.data || {}
    const result = calculateCPM(tasks || [], options || {})
    if (result.error) {
      ;(self as any).postMessage({
        ok: false,
        error: result.message || 'Circular dependency detected in task graph',
        code: result.error,
        cycleTaskIds: result.cycleTaskIds || [],
      })
      return
    }
    ;(self as any).postMessage({ ok: true, result: result.tasks })
  } catch (e: any) {
    ;(self as any).postMessage({ ok: false, error: e?.message || 'CPM worker error' })
  }
}

