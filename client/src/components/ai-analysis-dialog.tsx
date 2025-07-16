import { useState, useCallback, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Bot, BarChart3, Zap, Loader2, TestTube, MessageSquare } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface AiAnalysisDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pageType: 'dashboard' | 'projects' | 'engineering' | 'reports' | 'schedule';
  projectData: any;
  onOpenChat?: () => void;
}

interface CachedResponse {
  data: string;
  timestamp: number;
  pageType: string;
  analysisType: string;
}

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
const DEBOUNCE_DELAY = 1000; // 1 second

export function AiAnalysisDialog({ 
  open, 
  onOpenChange, 
  pageType, 
  projectData, 
  onOpenChat 
}: AiAnalysisDialogProps) {
  const [aiAnalysis, setAiAnalysis] = useState<string>("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [lastAnalysisTime, setLastAnalysisTime] = useState<number>(0);
  const { toast } = useToast();

  // Cache key generator
  const getCacheKey = (type: string, analysisType: string) => 
    `ai-analysis-${type}-${analysisType}`;

  // Get cached response
  const getCachedResponse = (analysisType: string): CachedResponse | null => {
    try {
      const cached = localStorage.getItem(getCacheKey(pageType, analysisType));
      if (cached) {
        const parsed: CachedResponse = JSON.parse(cached);
        if (Date.now() - parsed.timestamp < CACHE_DURATION) {
          return parsed;
        }
        localStorage.removeItem(getCacheKey(pageType, analysisType));
      }
    } catch (error) {
      console.error('Cache retrieval error:', error);
    }
    return null;
  };

  // Cache response
  const cacheResponse = (data: string, analysisType: string) => {
    try {
      const cached: CachedResponse = {
        data,
        timestamp: Date.now(),
        pageType,
        analysisType
      };
      localStorage.setItem(getCacheKey(pageType, analysisType), JSON.stringify(cached));
    } catch (error) {
      console.error('Cache storage error:', error);
    }
  };

  // Debounced analysis function
  const debouncedAnalysis = useCallback(
    (type: 'page' | 'complete' | 'validation') => {
      const now = Date.now();
      if (now - lastAnalysisTime < DEBOUNCE_DELAY) {
        toast({
          title: "Please wait",
          description: "Analysis is rate-limited. Please wait a moment before trying again.",
          variant: "destructive"
        });
        return;
      }
      setLastAnalysisTime(now);
      runAnalysis(type);
    },
    [lastAnalysisTime]
  );

  // Main analysis function with caching
  const runAnalysis = async (type: 'page' | 'complete' | 'validation') => {
    // Check cache first
    const cached = getCachedResponse(type);
    if (cached) {
      setAiAnalysis(cached.data);
      setAiError(null);
      toast({
        title: "From Cache",
        description: "Using cached analysis result",
        variant: "default"
      });
      return;
    }

    setAiLoading(true);
    setAiAnalysis("");
    setAiError(null);

    try {
      // Enhanced timeout with AbortController
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);

      let endpoint;
      if (type === 'page') {
        endpoint = '/api/ai/validate-page';
      } else if (type === 'complete') {
        endpoint = '/api/ai/validate-complete-application';
      } else if (type === 'validation') {
        endpoint = '/api/ai/validate-dashboard';
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          ...projectData, 
          pageType,
          currentPage: pageType 
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`${type.charAt(0).toUpperCase() + type.slice(1)} analysis failed: ${response.statusText}`);
      }

      const data = await response.json();
      const analysisResult = data.analysis || data.result || "Analysis completed successfully";
      
      setAiAnalysis(analysisResult);
      cacheResponse(analysisResult, type);
      
      toast({
        title: "Analysis Complete",
        description: `${type.charAt(0).toUpperCase() + type.slice(1)} analysis finished successfully`,
        variant: "default"
      });

    } catch (error) {
      console.error('AI analysis error:', error);
      
      if (error.name === 'AbortError') {
        setAiError("Analysis timed out. Please try again.");
        toast({
          title: "Request Timeout",
          description: "Analysis took too long. Please try again.",
          variant: "destructive"
        });
      } else {
        setAiError(`Analysis failed: ${error.message}`);
        toast({
          title: "Analysis Error",
          description: "AI analysis failed. Please try again.",
          variant: "destructive"
        });
      }
    } finally {
      setAiLoading(false);
    }
  };

  // Test API connection
  const testAPIConnection = async () => {
    setAiLoading(true);
    setAiAnalysis("");
    setAiError(null);

    try {
      const response = await fetch('/api/ai/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });

      const data = await response.json();
      
      if (data.success) {
        setAiAnalysis(`✅ API Connection Test: SUCCESS

Model: ${data.model}
Response: ${data.response}
Status: ${data.message}

The Claude AI API is working correctly. You can now use the analysis features.`);
        toast({
          title: "API Test Success",
          description: "Claude AI connection is working properly",
          variant: "default"
        });
      } else {
        setAiError(`API Test failed: ${data.error}`);
        toast({
          title: "API Test Failed",
          description: data.error || "API connection test failed",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('API test error:', error);
      setAiError("API test failed. Please check your connection and try again.");
      toast({
        title: "Test Error",
        description: "Failed to test API connection",
        variant: "destructive"
      });
    } finally {
      setAiLoading(false);
    }
  };

  // Clear all cached responses for current page
  const clearCache = () => {
    ['page', 'complete'].forEach(type => {
      localStorage.removeItem(getCacheKey(pageType, type));
    });
    toast({
      title: "Cache Cleared",
      description: "All cached analysis results have been cleared",
      variant: "default"
    });
  };

  // Get page-specific title and button text
  const getPageConfig = () => {
    switch (pageType) {
      case 'dashboard':
        return { title: 'AI Project Analysis', buttonText: 'Dashboard Analysis' };
      case 'projects':
        return { title: 'AI Project Analysis', buttonText: 'Projects Analysis' };
      case 'engineering':
        return { title: 'AI Engineering Analysis', buttonText: 'Engineering Analysis' };
      case 'reports':
        return { title: 'AI Reports Analysis', buttonText: 'Reports Analysis' };
      case 'schedule':
        return { title: 'AI Schedule Analysis', buttonText: 'Schedule Analysis' };
      default:
        return { title: 'AI Analysis', buttonText: 'Page Analysis' };
    }
  };

  const { title, buttonText } = getPageConfig();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <Bot className="h-5 w-5 mr-2 text-purple-600" />
            {title}
          </DialogTitle>
          <div className="flex flex-wrap gap-2 mt-3">
            <Button
              onClick={() => debouncedAnalysis('page')}
              disabled={aiLoading}
              variant="outline"
              size="sm"
              className="flex items-center gap-2 border-purple-200 hover:border-purple-300"
            >
              <BarChart3 className="w-4 h-4" />
              {buttonText}
            </Button>
            <Button
              onClick={() => debouncedAnalysis('complete')}
              disabled={aiLoading}
              size="sm"
              className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white"
            >
              <Zap className="w-4 h-4" />
              Complete App Analysis
            </Button>
            <Button
              onClick={() => debouncedAnalysis('validation')}
              disabled={aiLoading}
              size="sm"
              className="flex items-center gap-2 bg-orange-600 hover:bg-orange-700 text-white"
            >
              <TestTube className="w-4 h-4" />
              System Validation
            </Button>
            <Button
              onClick={testAPIConnection}
              disabled={aiLoading}
              variant="outline"
              size="sm"
              className="flex items-center gap-2 border-green-200 hover:border-green-300"
            >
              <TestTube className="w-4 h-4" />
              Test API
            </Button>
            {onOpenChat && (
              <Button
                onClick={onOpenChat}
                variant="outline"
                size="sm"
                className="flex items-center gap-2 border-blue-200 hover:border-blue-300"
              >
                <MessageSquare className="w-4 h-4" />
                Chat with AI
              </Button>
            )}
          </div>
        </DialogHeader>
        
        <div className="p-6">
          {aiLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
              <span className="ml-3 text-lg">Claude AI is analyzing your project...</span>
            </div>
          ) : aiError ? (
            <div className="flex flex-col items-center justify-center py-8">
              <div className="text-center text-red-600 mb-4">{aiError}</div>
              <Button 
                onClick={clearCache}
                variant="outline"
                size="sm"
                className="mt-2"
              >
                Clear Cache & Retry
              </Button>
            </div>
          ) : aiAnalysis ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-green-600">Analysis Results</CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[400px]">
                  <pre className="whitespace-pre-wrap text-sm bg-gray-50 dark:bg-gray-800 p-4 rounded-lg text-gray-900 dark:text-gray-100 font-medium leading-relaxed">
                    {aiAnalysis}
                  </pre>
                </ScrollArea>
                <div className="mt-4 flex justify-between items-center">
                  <Button 
                    onClick={clearCache}
                    variant="outline"
                    size="sm"
                  >
                    Clear Cache
                  </Button>
                  <span className="text-sm text-gray-500">
                    Results cached for 5 minutes
                  </span>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-600 mb-4">
                Click an analysis button to start comprehensive {pageType} validation
              </p>
              <div className="text-sm text-gray-500">
                <p>💡 Results are cached for 5 minutes</p>
                <p>⚡ Rate limited to prevent spam</p>
                <p>🔄 Mobile-responsive design</p>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}