import crypto from 'crypto'

type JobStatus = 'queued' | 'processing' | 'done' | 'error'

type Job = {
  id: string
  filename: string
  html: string
  status: JobStatus
  error?: string
  result?: Buffer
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
    let puppeteer: any = null
    try { puppeteer = require('puppeteer') } catch {}
    if (!puppeteer) {
      job.status = 'error'
      job.error = 'Puppeteer not installed on server'
      return
    }
    const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] })
    try {
      const page = await browser.newPage()
      await page.setContent(job.html, { waitUntil: 'networkidle0' })
      const pdf = await page.pdf({ format: 'A4', printBackground: true })
      job.result = Buffer.from(pdf)
      job.status = 'done'
    } finally {
      await browser.close()
    }
  } catch (e: any) {
    job.status = 'error'
    job.error = e?.message || 'Unknown PDF error'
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

