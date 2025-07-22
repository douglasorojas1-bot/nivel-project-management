/**
 * CRITICAL SECURITY INFRASTRUCTURE - Missing from entire application
 * Implements essential security patterns for production deployment
 */

import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

// Security Configuration
const SECURITY_CONFIG = {
  CORS_ORIGINS: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:5000'],
  MAX_REQUEST_SIZE: '10mb',
  RATE_LIMIT_WINDOW: 15 * 60 * 1000, // 15 minutes
  RATE_LIMIT_MAX: 100, // requests per window
  SESSION_SECRET: process.env.SESSION_SECRET || 'dev-secret-change-in-production',
  JWT_SECRET: process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production',
};

// Input Sanitization - Prevents XSS attacks
export const sanitizeInput = (input: string): string => {
  if (typeof input !== 'string') return '';
  
  return input
    .replace(/[<>]/g, '') // Remove potential script tags
    .replace(/javascript:/gi, '') // Remove javascript: URLs
    .replace(/on\w+=/gi, '') // Remove event handlers
    .trim()
    .slice(0, 1000); // Limit input length
};

// Recursive sanitization for objects
export const sanitizeObject = (obj: any): any => {
  if (typeof obj === 'string') {
    return sanitizeInput(obj);
  }
  
  if (Array.isArray(obj)) {
    return obj.map(sanitizeObject);
  }
  
  if (obj && typeof obj === 'object') {
    const sanitized: any = {};
    for (const [key, value] of Object.entries(obj)) {
      sanitized[sanitizeInput(key)] = sanitizeObject(value);
    }
    return sanitized;
  }
  
  return obj;
};

// Request sanitization middleware
export const sanitizeRequestMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Sanitize body
  if (req.body) {
    req.body = sanitizeObject(req.body);
  }
  
  // Sanitize query parameters
  if (req.query) {
    req.query = sanitizeObject(req.query);
  }
  
  // Sanitize params
  if (req.params) {
    req.params = sanitizeObject(req.params);
  }
  
  next();
};

// CORS Security Middleware
export const corsSecurityMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  
  if (!origin || SECURITY_CONFIG.CORS_ORIGINS.includes(origin)) {
    res.header('Access-Control-Allow-Origin', origin || '*');
    res.header('Access-Control-Allow-Credentials', 'true');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  } else {
    return res.status(403).json({ error: 'CORS policy violation' });
  }
  
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
};

// Security Headers Middleware
export const securityHeadersMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Prevent XSS attacks
  res.header('X-XSS-Protection', '1; mode=block');
  
  // Prevent MIME type sniffing
  res.header('X-Content-Type-Options', 'nosniff');
  
  // Prevent clickjacking
  res.header('X-Frame-Options', 'DENY');
  
  // Enforce HTTPS in production
  if (process.env.NODE_ENV === 'production') {
    res.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  
  // Content Security Policy
  res.header('Content-Security-Policy', 
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
    "style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: https:; " +
    "connect-src 'self' https://api.x.ai;"
  );
  
  next();
};

// Rate Limiting Store (In-memory for development, should use Redis in production)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

// Rate Limiting Middleware
export const rateLimitMiddleware = (maxRequests = 100, windowMs = 15 * 60 * 1000) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const identifier = req.ip || req.connection.remoteAddress || 'unknown';
    const now = Date.now();
    const entry = rateLimitStore.get(identifier);
    
    if (!entry || now > entry.resetTime) {
      rateLimitStore.set(identifier, { count: 1, resetTime: now + windowMs });
      return next();
    }
    
    if (entry.count >= maxRequests) {
      res.header('X-RateLimit-Limit', maxRequests.toString());
      res.header('X-RateLimit-Remaining', '0');
      res.header('X-RateLimit-Reset', new Date(entry.resetTime).toISOString());
      
      return res.status(429).json({
        error: 'Too many requests',
        message: `Rate limit exceeded. Try again in ${Math.ceil((entry.resetTime - now) / 1000)} seconds`,
        retryAfter: Math.ceil((entry.resetTime - now) / 1000)
      });
    }
    
    entry.count++;
    res.header('X-RateLimit-Limit', maxRequests.toString());
    res.header('X-RateLimit-Remaining', (maxRequests - entry.count).toString());
    res.header('X-RateLimit-Reset', new Date(entry.resetTime).toISOString());
    
    next();
  };
};

// Request Logging Middleware for Security Monitoring
export const securityLoggingMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const startTime = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const logLevel = res.statusCode >= 400 ? 'WARN' : 'INFO';
    
    console.log(`[${logLevel}] ${req.method} ${req.originalUrl} - ${res.statusCode} - ${duration}ms - ${req.ip}`);
    
    // Log suspicious activity
    if (res.statusCode === 429 || res.statusCode === 403) {
      console.warn(`[SECURITY] Suspicious activity from ${req.ip}: ${req.method} ${req.originalUrl} - ${res.statusCode}`);
    }
  });
  
  next();
};

// Schema for environment validation
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default(5000),
  SESSION_SECRET: z.string().min(32),
  JWT_SECRET: z.string().min(32),
  XAI_API_KEY: z.string().optional(),
  ALLOWED_ORIGINS: z.string().optional(),
});

// Environment validation
export const validateEnvironment = () => {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    console.error('❌ Environment validation failed:', error);
    if (process.env.NODE_ENV === 'production') {
      console.error('💀 CRITICAL: Production environment misconfigured. Application cannot start.');
      process.exit(1);
    }
    console.warn('⚠️  Warning: Development environment using insecure defaults');
    return envSchema.parse({
      ...process.env,
      SESSION_SECRET: 'dev-secret-insecure-change-me',
      JWT_SECRET: 'dev-jwt-secret-insecure-change-me',
    });
  }
};

// Production Readiness Checklist
export const productionReadinessCheck = () => {
  const issues: string[] = [];
  
  if (process.env.NODE_ENV === 'production') {
    if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET === 'dev-secret-change-in-production') {
      issues.push('SESSION_SECRET not set or using default value');
    }
    
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'dev-jwt-secret-change-in-production') {
      issues.push('JWT_SECRET not set or using default value');
    }
    
    if (!process.env.XAI_API_KEY) {
      issues.push('XAI_API_KEY not configured');
    }
    
    if (!process.env.ALLOWED_ORIGINS) {
      issues.push('ALLOWED_ORIGINS not configured');
    }
    
    if (issues.length > 0) {
      console.error('💀 PRODUCTION DEPLOYMENT BLOCKED:');
      issues.forEach(issue => console.error(`   - ${issue}`));
      process.exit(1);
    }
  }
  
  console.log('✅ Security configuration validated');
};