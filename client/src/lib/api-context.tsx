import React, { createContext, useContext, ReactNode, useEffect, useState } from 'react';
import { devLog } from './debug-cleaner';
import { validateRequest, validateResponse } from './url-utils';
import { clearExpiredCache, getCachedData, setCachedData } from './cache-utils';
import { DEFAULT_VALUES, API_ENDPOINTS } from './constants';
import { processOfflineQueue, useCacheManager } from './cache-management';

// Item #6: React Query already provides caching + invalidation; the legacy
// ApiContext localStorage response cache creates dual-cache inconsistency.
// Keep the code path available for debugging, but disable by default.
const ENABLE_API_CONTEXT_RESPONSE_CACHE =
  import.meta.env.VITE_ENABLE_API_CONTEXT_RESPONSE_CACHE === 'true';

interface ApiContextType {
  apiRequest: (method: string, url: string, data?: any) => Promise<Response>;
  isOnline: boolean;
  baseUrl: string;
}

const ApiContext = createContext<ApiContextType | undefined>(undefined);

export const useApiContext = (): ApiContextType => {
  const context = useContext(ApiContext);
  if (!context) {
    throw new Error('useApiContext must be used within an ApiProvider. Please wrap your component with ApiProvider.');
  }
  return context;
};

export const useOptionalApiContext = (): ApiContextType | undefined => {
  return useContext(ApiContext);
};

interface ApiProviderProps {
  children: ReactNode;
}

export const ApiProvider: React.FC<ApiProviderProps> = ({ children }) => {
  const baseUrl = import.meta.env.VITE_API_BASE_URL || window.location.origin;
  const [isOnline, setIsOnline] = React.useState(navigator.onLine);
  
  // Initialize cache management
  useCacheManager();
  
  // Improved Queue Integration: Better online/offline detection and queue processing
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      devLog.log('📶 Network restored - processing offline queue');
      
      // Dispatch restoration event
      window.dispatchEvent(new CustomEvent('online-restore', {
        detail: { type: 'default', message: 'Network restored' }
      }));
      
      // Process queue with the correctly scoped apiRequest
      processOfflineQueue(apiRequest);
    };
    
    const handleOffline = () => {
      setIsOnline(false);
      devLog.log('📵 Network lost - entering offline mode');
      
      // Dispatch offline notification
      window.dispatchEvent(new CustomEvent('offline-queue', {
        detail: { type: 'default', message: 'Network lost' }
      }));
    };
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    // Process queue immediately if we're already online
    if (navigator.onLine) {
      processOfflineQueue(apiRequest);
    }
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const apiRequest = async (method: string, url: string, data?: any): Promise<Response> => {
    // Early validation for performance
    if (method !== 'GET' && method !== 'POST' && method !== 'PUT' && method !== 'PATCH' && method !== 'DELETE') {
      throw new Error(`Invalid HTTP method: ${method}`);
    }

    // Validate request
    const validationResult = validateRequest(method, url, data);
    if (!validationResult.isValid) {
      throw new Error(`Invalid request: ${validationResult.errors.join(', ')}`);
    }

    // Clear expired cache entries (only when response cache is enabled)
    if (ENABLE_API_CONTEXT_RESPONSE_CACHE) {
      clearExpiredCache();
    }

    // Check cache for GET requests only
    if (method === 'GET') {
      const cachedData = ENABLE_API_CONTEXT_RESPONSE_CACHE ? getCachedData(url) : null;
      if (cachedData) {
        return new Response(JSON.stringify(cachedData), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    }

    try {
      const fullUrl = url.startsWith('http') ? url : `${baseUrl}${url}`;
      
      // Enhanced timeout handling
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), DEFAULT_VALUES.API_TIMEOUT);
      
      const requestOptions: RequestInit = {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        signal: controller.signal,
      };

      if (data && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
        requestOptions.body = JSON.stringify(data);
      }

      const response = await fetch(fullUrl, requestOptions);
      clearTimeout(timeoutId);

      // Enhanced error handling
      if (!response.ok) {
        const safeMessage =
          response.status === 401 ? 'Unauthorized'
            : response.status === 403 ? 'Forbidden'
              : response.status === 404 ? 'Not found'
                : response.status >= 500 ? 'Server error'
                  : 'Request failed';
        const err = new Error(safeMessage) as Error & { status?: number };
        err.status = response.status;
        throw err;
      }

      // Validate response
      const responseValidation = validateResponse(response);
      if (!responseValidation.isValid) {
        throw new Error(`Invalid response: ${responseValidation.errors.join(', ')}`);
      }

      // Cache successful GET responses only
      if (method === 'GET' && response.ok) {
        try {
          const responseData = await response.clone().json();
          if (ENABLE_API_CONTEXT_RESPONSE_CACHE) {
            setCachedData(url, responseData, DEFAULT_VALUES.CACHE_TTL);
          }
        } catch (cacheError: unknown) {
          // Don't fail the entire request if caching fails
          console.warn('Failed to cache response:', cacheError);
        }
      }

      return response;
    } catch (error: unknown) {
      // Enhanced error handling with specific error types
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          throw new Error(`Request timeout after ${DEFAULT_VALUES.API_TIMEOUT}ms`);
        }
        
        if (error.message.includes('fetch')) {
          throw new Error('Network error: Unable to connect to server');
        }
      }
      
      console.error('API request failed:', error);
      throw error;
    }
  };

  const contextValue: ApiContextType = {
    apiRequest,
    isOnline,
    baseUrl,
  };

  return (
    <ApiContext.Provider value={contextValue}>
      {children}
    </ApiContext.Provider>
  );
};