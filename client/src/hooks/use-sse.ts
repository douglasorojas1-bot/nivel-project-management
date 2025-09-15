import { useEffect, useRef } from 'react'
import { queryClient } from '@/lib/queryClient'

type Options = {
  enabled?: boolean
  onEvent?: (evt: MessageEvent) => void
}

export function useProjectSSE(projectId: number | undefined, options: Options = {}) {
  const esRef = useRef<EventSource | null>(null)

  useEffect(() => {
    if (!projectId || options.enabled === false) return
    const url = `/api/projects/${projectId}/stream`
    const es = new EventSource(url)
    esRef.current = es

    const invalidate = () => {
      // Invalidate the dashboard + baselines queries for this project
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/dashboard`] })
      queryClient.invalidateQueries({ queryKey: ['/api/baselines', projectId] })
    }

    es.addEventListener('task:create', invalidate)
    es.addEventListener('task:update', invalidate)
    es.addEventListener('task:progress', invalidate)
    es.addEventListener('task:cost', invalidate)
    es.addEventListener('baseline:create', invalidate)
    es.addEventListener('baseline:activate', invalidate)
    es.onmessage = (evt) => { options.onEvent?.(evt as any) }

    return () => {
      try { es.close() } catch {}
      esRef.current = null
    }
  }, [projectId, options.enabled])
}

