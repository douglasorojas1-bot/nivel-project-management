import React, { createContext, useContext, ReactNode } from 'react';
import { validateRequest, validateResponse } from './url-utils';
import { clearExpiredCache, getCachedData, setCachedData } from './cache-utils';
import { DEFAULT_VALUES, API_ENDPOINTS } from './constants';

interface ApiContextType {
  apiRequest: (method: string, url: string, data?: any) => Promise<Response>;
  isOnline: boolean;
  baseUrl: string;
}

const ApiContext = createContext<ApiContextType | undefined>(undefined);

export const useApiContext = (): ApiContextType => {
  const context = useContext(ApiContext);
  if (!context) {
    throw new Error('useApiContext must be used within an ApiProvider');
  }
  return context;
};

interface ApiProviderProps {
  children: ReactNode;
}

export const ApiProvider: React.FC<ApiProviderProps> = ({ children }) => {
  const baseUrl = import.meta.env.VITE_API_BASE_URL || window.location.origin;
  const isOnline = navigator.onLine;

  const apiRequest = async (method: string, url: string, data?: any): Promise<Response> => {
    // Validate request
    const validationResult = validateRequest(method, url, data);
    if (!validationResult.isValid) {
      throw new Error(`Invalid request: ${validationResult.errors.join(', ')}`);
    }

    // Clear expired cache entries
    clearExpiredCache();

    // Check cache for GET requests
    if (method === 'GET') {
      const cachedData = getCachedData(url);
      if (cachedData) {
        return new Response(JSON.stringify(cachedData), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    }

    try {
      const fullUrl = url.startsWith('http') ? url : `${baseUrl}${url}`;
      
      const requestOptions: RequestInit = {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        timeout: DEFAULT_VALUES.API_TIMEOUT,
      };

      if (data && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
        requestOptions.body = JSON.stringify(data);
      }

      const response = await fetch(fullUrl, requestOptions);

      // Validate response
      const responseValidation = validateResponse(response);
      if (!responseValidation.isValid) {
        throw new Error(`Invalid response: ${responseValidation.errors.join(', ')}`);
      }

      // Cache successful GET responses
      if (method === 'GET' && response.ok) {
        const responseData = await response.clone().json();
        setCachedData(url, responseData, DEFAULT_VALUES.CACHE_TTL);
      }

      return response;
    } catch (error) {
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