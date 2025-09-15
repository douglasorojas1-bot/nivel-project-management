import type { Response } from 'express'

type SSEClient = {
  projectId: number
  res: Response
}

// In-memory registry of SSE clients keyed by projectId
const clients = new Map<number, Set<Response>>()

export function addSSEClient(projectId: number, res: Response) {
  if (!clients.has(projectId)) clients.set(projectId, new Set())
  clients.get(projectId)!.add(res)
}

export function removeSSEClient(projectId: number, res: Response) {
  const set = clients.get(projectId)
  if (!set) return
  set.delete(res)
  if (set.size === 0) clients.delete(projectId)
}

export function broadcastProjectEvent(projectId: number, event: string, payload: any) {
  const set = clients.get(projectId)
  if (!set || set.size === 0) return
  const data = JSON.stringify({ event, payload, timestamp: Date.now() })
  for (const res of set) {
    try {
      res.write(`event: ${event}\n`)
      res.write(`data: ${data}\n\n`)
    } catch (_) {
      // Ignore broken pipe; client will be removed on close
    }
  }
}

export function getSSEStats() {
  let total = 0
  const detail: Record<string, number> = {}
  for (const [pid, set] of clients.entries()) {
    detail[String(pid)] = set.size
    total += set.size
  }
  return { total, detail }
}

