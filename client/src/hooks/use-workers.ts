import { useEffect, useRef, useState } from 'react'
import type { Task } from '@shared/schema'

export function useCPMWorker(
  tasks: Task[],
  enabled: boolean = true,
  requiredFinishDate?: Date | string | null,
) {
  const workerRef = useRef<Worker | null>(null)
  const [result, setResult] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) return
    setLoading(true)
    setError(null)
    try {
      const w = new Worker(new URL('../workers/cpm.worker.ts', import.meta.url), { type: 'module' })
      workerRef.current = w
      w.onmessage = (e: MessageEvent) => {
        const { ok, result, error } = (e.data || {}) as any
        if (ok) {
          setResult(result)
          setError(null)
        } else {
          setError(error || 'CPM worker error')
        }
        setLoading(false)
        try { w.terminate() } catch {}
        workerRef.current = null
      }
      w.postMessage({
        tasks,
        options: { requiredFinishDate: requiredFinishDate ?? null },
      })
    } catch (e: any) {
      setError(e?.message || 'Failed to start CPM worker')
      setLoading(false)
    }
    return () => {
      try { workerRef.current?.terminate() } catch {}
      workerRef.current = null
    }
  }, [enabled, requiredFinishDate, tasks.length])

  return { cpmTasks: result, loading, error }
}

