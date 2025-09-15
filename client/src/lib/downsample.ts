// Simple Largest-Triangle-Three-Buckets downsampling for time series
// https://skemman.is/bitstream/1946/15343/3/SS_MSthesis.pdf

export function downsampleLTTB<T extends Record<string, any>>(
  data: T[],
  xKey: keyof T,
  yKey: keyof T,
  threshold: number
): T[] {
  const n = data.length
  if (threshold >= n || threshold === 0) return data.slice()
  const sampled: T[] = []
  let a = 0
  const bucketSize = (n - 2) / (threshold - 2)
  sampled.push(data[a])
  for (let i = 0; i < threshold - 2; i++) {
    const start = Math.floor((i + 1) * bucketSize) + 1
    const end = Math.floor((i + 2) * bucketSize) + 1
    const avgRangeStart = Math.floor((i + 1) * bucketSize) + 1
    const avgRangeEnd = Math.floor((i + 2) * bucketSize) + 1
    let avgX = 0, avgY = 0
    const avgRangeLength = avgRangeEnd - avgRangeStart
    for (let j = avgRangeStart; j < avgRangeEnd; j++) {
      avgX += Number(data[j][xKey] as any)
      avgY += Number(data[j][yKey] as any)
    }
    avgX /= Math.max(1, avgRangeLength)
    avgY /= Math.max(1, avgRangeLength)
    let maxArea = -1
    let nextA = start
    const rangeEnd = Math.min(end, n)
    for (let j = start; j < rangeEnd; j++) {
      const area = Math.abs(
        (Number(data[a][xKey] as any) - avgX) * (Number(data[j][yKey] as any) - Number(data[a][yKey] as any)) -
        (Number(data[a][xKey] as any) - Number(data[j][xKey] as any)) * (avgY - Number(data[a][yKey] as any))
      )
      if (area > maxArea) {
        maxArea = area
        nextA = j
      }
    }
    sampled.push(data[nextA])
    a = nextA
  }
  sampled.push(data[n - 1])
  return sampled
}

