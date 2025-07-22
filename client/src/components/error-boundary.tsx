/**
 * REACT ERROR BOUNDARY SYSTEM - Missing from entire application
 * Prevents component crashes from breaking the entire UI
 */

import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home, Bug } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  level?: 'page' | 'component' | 'critical';
}

interface State {
  hasError: boolean;
  error?: Error;
  errorInfo?: ErrorInfo;
  errorId: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { 
      hasError: false, 
      errorId: '' 
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      errorId: `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ errorInfo });
    
    // Log error with context
    console.error('🚫 React Error Boundary Caught Error:', {
      errorId: this.state.errorId,
      error: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      level: this.props.level || 'component',
      timestamp: new Date().toISOString()
    });

    // In production, send to monitoring service
    if (process.env.NODE_ENV === 'production') {
      // sendErrorToMonitoringService(error, errorInfo, this.state.errorId);
    }
  }

  handleRetry = () => {
    this.setState({ 
      hasError: false, 
      error: undefined, 
      errorInfo: undefined,
      errorId: ''
    });
  };

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      // Custom fallback UI
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const { level = 'component' } = this.props;
      const { error, errorId } = this.state;

      // Critical level - full page error
      if (level === 'critical') {
        return (
          <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
            <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-6 text-center">
              <div className="mb-4">
                <AlertTriangle className="mx-auto h-12 w-12 text-red-500" />
              </div>
              
              <h1 className="text-2xl font-bold text-gray-900 mb-2">
                Application Error
              </h1>
              
              <p className="text-gray-600 mb-6">
                A critical error occurred. Please try refreshing the page or contact support.
              </p>
              
              <div className="space-y-3">
                <button
                  onClick={this.handleReload}
                  className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                >
                  <RefreshCw className="h-4 w-4" />
                  Reload Application
                </button>
                
                <button
                  onClick={this.handleGoHome}
                  className="w-full flex items-center justify-center gap-2 bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700"
                >
                  <Home className="h-4 w-4" />
                  Go to Dashboard
                </button>
              </div>
              
              {process.env.NODE_ENV === 'development' && (
                <details className="mt-6 text-left">
                  <summary className="cursor-pointer text-sm text-gray-500 hover:text-gray-700">
                    <Bug className="inline h-4 w-4 mr-1" />
                    Error Details (Development)
                  </summary>
                  <div className="mt-2 p-3 bg-gray-100 rounded text-xs font-mono">
                    <p><strong>Error ID:</strong> {errorId}</p>
                    <p><strong>Message:</strong> {error?.message}</p>
                    <pre className="mt-2 whitespace-pre-wrap">{error?.stack}</pre>
                  </div>
                </details>
              )}
            </div>
          </div>
        );
      }

      // Page level error
      if (level === 'page') {
        return (
          <div className="flex items-center justify-center min-h-96 bg-white rounded-lg shadow">
            <div className="text-center p-8">
              <AlertTriangle className="mx-auto h-16 w-16 text-yellow-500 mb-4" />
              
              <h2 className="text-xl font-semibold text-gray-900 mb-2">
                Page Error
              </h2>
              
              <p className="text-gray-600 mb-6 max-w-sm">
                This page encountered an error. Try refreshing or navigating back.
              </p>
              
              <div className="flex gap-3 justify-center">
                <button
                  onClick={this.handleRetry}
                  className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
                >
                  <RefreshCw className="h-4 w-4" />
                  Try Again
                </button>
                
                <button
                  onClick={this.handleGoHome}
                  className="flex items-center gap-2 bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700"
                >
                  <Home className="h-4 w-4" />
                  Dashboard
                </button>
              </div>

              {process.env.NODE_ENV === 'development' && (
                <details className="mt-4 text-left">
                  <summary className="cursor-pointer text-sm text-gray-500">
                    Debug Info
                  </summary>
                  <div className="mt-2 p-2 bg-gray-100 rounded text-xs">
                    <p>Error ID: {errorId}</p>
                    <p>{error?.message}</p>
                  </div>
                </details>
              )}
            </div>
          </div>
        );
      }

      // Component level error (default)
      return (
        <div className="border border-red-200 bg-red-50 rounded-lg p-4 my-4">
          <div className="flex items-start">
            <AlertTriangle className="h-5 w-5 text-red-400 mt-0.5 mr-3" />
            
            <div className="flex-1">
              <h3 className="text-sm font-medium text-red-800">
                Component Error
              </h3>
              
              <p className="text-sm text-red-700 mt-1">
                This component failed to load. Try refreshing the page.
              </p>
              
              <button
                onClick={this.handleRetry}
                className="mt-2 text-sm text-red-600 hover:text-red-800 underline"
              >
                Retry component
              </button>

              {process.env.NODE_ENV === 'development' && (
                <details className="mt-2">
                  <summary className="text-xs text-red-600 cursor-pointer">
                    Technical Details
                  </summary>
                  <div className="mt-1 text-xs text-red-600 font-mono">
                    {error?.message}
                  </div>
                </details>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Higher-order component for wrapping components with error boundaries
export const withErrorBoundary = <P extends object>(
  Component: React.ComponentType<P>,
  level?: 'page' | 'component' | 'critical'
) => {
  return (props: P) => (
    <ErrorBoundary level={level}>
      <Component {...props} />
    </ErrorBoundary>
  );
};

// Hook for programmatic error handling
export const useErrorHandler = () => {
  const handleError = (error: Error, context?: string) => {
    console.error(`🚫 Programmatic Error ${context ? `(${context})` : ''}:`, error);
    
    // In a real app, you might want to show a toast or update global state
    throw error; // Will be caught by nearest error boundary
  };

  return { handleError };
};