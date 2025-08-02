// Debug code cleaner for production builds
// This file helps identify and remove debug code

export const isProduction = import.meta.env.PROD;

// Safe console wrapper that only logs in development
export const devLog = {
  log: (...args: any[]) => {
    if (!isProduction) {
      console.log(...args);
    }
  },
  warn: (...args: any[]) => {
    if (!isProduction) {
      console.warn(...args);
    }
  },
  error: (...args: any[]) => {
    // Always log errors, even in production
    console.error(...args);
  },
  debug: (...args: any[]) => {
    if (!isProduction) {
      console.log('[DEBUG]', ...args);
    }
  }
};

// Performance monitoring wrapper
export const perfLog = (label: string, fn: () => void) => {
  if (!isProduction) {
    console.time(label);
    fn();
    console.timeEnd(label);
  } else {
    fn();
  }
};

// Audit trail for debugging in development
export const auditLog = (action: string, data?: any) => {
  if (!isProduction) {
    console.log(`🔍 [AUDIT] ${action}:`, data);
  }
};