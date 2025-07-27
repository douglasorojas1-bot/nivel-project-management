
import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';
import { Bot, BarChart3, Zap, MessageCircle, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { Alert, AlertDescription } from './ui/alert';

interface AIAnalysisDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  pageSpecificAnalysisLabel: string;
  onPageSpecificAnalysis: () => Promise<void>;
  onCompleteApplicationAnalysis: () => Promise<void>;
  onChatWithAI?: () => void;
  loading: boolean;
  error: string | null;
  analysisResult: string | null;
  showChat?: boolean;
}

export function ReusableAIAnalysisDialog({
  open,
  onOpenChange,
  title,
  pageSpecificAnalysisLabel,
  onPageSpecificAnalysis,
  onCompleteApplicationAnalysis,
  onChatWithAI,
  loading,
  error,
  analysisResult,
  showChat = false
}: AIAnalysisDialogProps) {
  const [retryCount, setRetryCount] = useState(0);
  const maxRetries = 2;

  const handleRetry = async (analysisType: 'page' | 'complete') => {
    if (retryCount < maxRetries) {
      setRetryCount(prev => prev + 1);
      try {
        if (analysisType === 'page') {
          await onPageSpecificAnalysis();
        } else {
          await onCompleteApplicationAnalysis();
        }
      } catch (err) {
        console.error('Retry failed:', err);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <Bot className="h-5 w-5 mr-2 text-purple-600" />
            {title}
          </DialogTitle>
          <div className="flex gap-3 mt-3">
            <Button
              onClick={onPageSpecificAnalysis}
              disabled={loading}
              variant="outline"
              size="sm"
              className="flex items-center gap-2 border-purple-200 hover:border-purple-300"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <BarChart3 className="w-4 h-4" />
              )}
              {pageSpecificAnalysisLabel}
            </Button>
            
            <Button
              onClick={onCompleteApplicationAnalysis}
              disabled={loading}
              size="sm"
              className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Zap className="w-4 h-4" />
              )}
              Complete App Analysis
            </Button>

            {showChat && onChatWithAI && (
              <Button
                onClick={onChatWithAI}
                variant="outline"
                size="sm"
                className="flex items-center gap-2 border-blue-200 hover:border-blue-300"
              >
                <MessageCircle className="w-4 h-4" />
                Chat with AI
              </Button>
            )}
          </div>
        </DialogHeader>

        <div className="mt-6">
          {error && (
            <Alert className="mb-4 border-red-200 bg-red-50">
              <AlertCircle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-800">
                <div className="flex items-center justify-between">
                  <span>{error}</span>
                  {retryCount < maxRetries && (
                    <div className="flex gap-2">
                      <Button
                        onClick={() => handleRetry('page')}
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs"
                      >
                        <RefreshCw className="w-3 h-3 mr-1" />
                        Retry Page Analysis
                      </Button>
                      <Button
                        onClick={() => handleRetry('complete')}
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs"
                      >
                        <RefreshCw className="w-3 h-3 mr-1" />
                        Retry Complete Analysis
                      </Button>
                    </div>
                  )}
                </div>
                {retryCount > 0 && (
                  <div className="text-xs mt-2 opacity-75">
                    Retry attempt {retryCount} of {maxRetries}
                  </div>
                )}
              </AlertDescription>
            </Alert>
          )}

          {loading && (
            <div className="flex items-center justify-center py-8">
              <div className="flex items-center gap-3">
                <Loader2 className="h-6 w-6 animate-spin text-purple-600" />
                <span className="text-sm text-muted-foreground">
                  Running AI analysis...
                </span>
              </div>
            </div>
          )}

          {analysisResult && !loading && (
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <h4 className="font-medium mb-2 flex items-center">
                <Bot className="h-4 w-4 mr-2 text-purple-600" />
                AI Analysis Results
              </h4>
              <div className="prose max-w-none text-sm">
                <pre className="whitespace-pre-wrap font-sans">
                  {analysisResult}
                </pre>
              </div>
            </div>
          )}

          {!analysisResult && !loading && !error && (
            <div className="text-center py-8 text-muted-foreground">
              <Bot className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>Select an analysis option above to get AI insights</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
