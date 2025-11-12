import crypto from 'crypto'
import { renderPdfFromHtml } from './pdf-renderer'

type JobStatus = 'queued' | 'processing' | 'done' | 'error'

type Job = {
  id: string
  filename: string
  html: string
  status: JobStatus
  error?: string
  result?: Buffer
  engine?: string
}

const queue: Job[] = []
const jobs = new Map<string, Job>()
let processing = false

function next() {
  if (processing) return
  const job = queue.shift()
  if (!job) return
  processing = true
  job.status = 'processing'
  processJob(job).finally(() => {
    processing = false
    // Continue with next
    setImmediate(next)
  })
}

async function processJob(job: Job) {
  try {
    const { buffer, engine } = await renderPdfFromHtml(job.html)
    job.result = buffer
    job.engine = engine
    job.status = 'done'
    console.log(`📄 PDF job ${job.id} rendered with ${engine}`)
  } catch (e: any) {
    job.status = 'error'
    job.error = e?.message || 'Unknown PDF error'
    console.error(`❌ PDF job ${job.id} failed:`, e)
  }
}

export function enqueuePDF(html: string, filename: string) {
  const id = crypto.randomBytes(8).toString('hex')
  const job: Job = { id, filename, html, status: 'queued' }
  jobs.set(id, job)
  queue.push(job)
  next()
  return id
}

export function getJobStatus(id: string) {
  const job = jobs.get(id)
  if (!job) return null
  return { id: job.id, status: job.status, error: job.error }
}

export function getJobResult(id: string) {
  const job = jobs.get(id)
  if (!job || job.status !== 'done' || !job.result) return null
  return { filename: job.filename, pdf: job.result }
}

