/**
 * Simple rate limiter for AI agent queries
 * Tracks usage by IP address with $0.05 per request
 */

interface RateLimitEntry {
  count: number;
  lastReset: number;
  totalCost: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

export class RateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly costPerRequest: number;

  constructor(maxRequests = 100, windowMs = 60000, costPerRequest = 0.05) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.costPerRequest = costPerRequest;
  }

  checkLimit(ip: string): { allowed: boolean; remaining: number; cost: number; resetTime: number } {
    const now = Date.now();
    const entry = rateLimitStore.get(ip);

    if (!entry || now - entry.lastReset > this.windowMs) {
      // Reset or create new entry
      rateLimitStore.set(ip, {
        count: 1,
        lastReset: now,
        totalCost: this.costPerRequest
      });
      
      return {
        allowed: true,
        remaining: this.maxRequests - 1,
        cost: this.costPerRequest,
        resetTime: now + this.windowMs
      };
    }

    if (entry.count >= this.maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        cost: entry.totalCost,
        resetTime: entry.lastReset + this.windowMs
      };
    }

    entry.count++;
    entry.totalCost += this.costPerRequest;
    rateLimitStore.set(ip, entry);

    return {
      allowed: true,
      remaining: this.maxRequests - entry.count,
      cost: entry.totalCost,
      resetTime: entry.lastReset + this.windowMs
    };
  }

  getTotalUsage(): { totalRequests: number; totalCost: number } {
    let totalRequests = 0;
    let totalCost = 0;

    for (const entry of rateLimitStore.values()) {
      totalRequests += entry.count;
      totalCost += entry.totalCost;
    }

    return { totalRequests, totalCost };
  }
}

export const agentRateLimiter = new RateLimiter(100, 60000, 0.05); // 100 requests per minute, $0.05 per request