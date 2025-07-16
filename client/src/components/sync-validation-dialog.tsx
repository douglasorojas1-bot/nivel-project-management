import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Bot, CheckCircle, XCircle, AlertCircle, Loader2, BarChart3, Zap, TestTube } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface SyncValidationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectData: any;
}

export function SyncValidationDialog({ open, onOpenChange, projectData }: SyncValidationDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<string>("");
  const [aiError, setAiError] = useState<string | null>(null);
  const { toast } = useToast();

  const runAIValidation = async () => {
    if (!projectData?.project || !projectData?.tasks) {
      toast({
        title: "Validation Error",
        description: "No project data available for validation",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    setAiAnalysis("");
    setAiError(null);

    try {
      // Add timeout to prevent hanging requests
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
      
      const response = await fetch('/api/ai/validate-dashboard', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectId: projectData.project.id,
          currentPage: 'dashboard',
          project: projectData.project,
          tasks: projectData.tasks,
          earnedValueMetrics: projectData.earnedValueMetrics
        }),
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error('AI validation failed');
      }

      const data = await response.json();
      setAiAnalysis(data.analysis);
      
      toast({
        title: "AI Validation Complete",
        description: "Claude AI has analyzed your project data",
        variant: "default",
      });

    } catch (error) {
      console.error('AI validation error:', error);
      if (error.name === 'AbortError') {
        setAiError("AI request timed out. Please try again.");
        toast({
          title: "Request Timeout",
          description: "AI analysis took too long. Please try again.",
          variant: "destructive",
        });
      } else {
        setAiError("AI validation failed. Please try again.");
        toast({
          title: "Validation Error",
          description: "Failed to get AI analysis. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const runCompleteApplicationAnalysis = async () => {
    if (!projectData?.project || !projectData?.tasks) {
      toast({
        title: "Analysis Error",
        description: "No project data available for analysis",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    setAiAnalysis("");
    setAiError(null);

    try {
      // Add timeout to prevent hanging requests
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
      
      const response = await fetch('/api/ai/validate-complete-application', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectId: projectData.project.id,
          currentPage: 'dashboard',
          project: projectData.project,
          tasks: projectData.tasks,
          earnedValueMetrics: projectData.earnedValueMetrics
        }),
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error('Complete analysis failed');
      }

      const data = await response.json();
      setAiAnalysis(data.analysis);
      
      toast({
        title: "Complete Analysis Done",
        description: "Claude AI has analyzed your entire application",
        variant: "default",
      });

    } catch (error) {
      console.error('Complete analysis error:', error);
      if (error.name === 'AbortError') {
        setAiError("AI request timed out. Please try again.");
        toast({
          title: "Request Timeout",
          description: "Complete analysis took too long. Please try again.",
          variant: "destructive",
        });
      } else {
        setAiError("Complete analysis failed. Please try again.");
        toast({
          title: "Analysis Error",
          description: "Failed to get complete analysis. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-run validation when dialog opens
  useEffect(() => {
    if (open && projectData?.project) {
      runAIValidation();
    }
  }, [open, projectData?.project]);

  const testAPIConnection = async () => {
    setIsLoading(true);
    setAiAnalysis("");
    setAiError(null);

    try {
      const response = await fetch('/api/ai/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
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
          variant: "default",
        });
      } else {
        setAiError(`API Test failed: ${data.error}`);
        toast({
          title: "API Test Failed",
          description: data.error || "API connection test failed",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('API test error:', error);
      setAiError("API test failed. Please check your connection and try again.");
      toast({
        title: "Test Error",
        description: "Failed to test API connection",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <Bot className="h-5 w-5 mr-2 text-purple-600" />
            AI Project Validation
          </DialogTitle>
          <div className="flex gap-3 mt-3">
            <Button
              onClick={runAIValidation}
              disabled={isLoading}
              variant="outline"
              size="sm"
              className="flex items-center gap-2 border-purple-200 hover:border-purple-300"
            >
              <BarChart3 className="w-4 h-4" />
              Dashboard Analysis
            </Button>
            <Button
              onClick={runCompleteApplicationAnalysis}
              disabled={isLoading}
              size="sm"
              className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white"
            >
              <Zap className="w-4 h-4" />
              Complete App Analysis
            </Button>
            <Button
              onClick={testAPIConnection}
              disabled={isLoading}
              variant="outline"
              size="sm"
              className="flex items-center gap-2 border-green-200 hover:border-green-300"
            >
              <TestTube className="w-4 h-4" />
              Test API
            </Button>
          </div>
        </DialogHeader>

        <div className="p-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
              <span className="ml-3 text-lg">Claude AI is analyzing your project...</span>
            </div>
          ) : aiError ? (
            <div className="flex items-center justify-center py-8">
              <XCircle className="h-8 w-8 text-red-500" />
              <span className="ml-3 text-lg text-red-600">{aiError}</span>
            </div>
          ) : aiAnalysis ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <CheckCircle className="h-5 w-5 mr-2 text-green-600" />
                  AI Analysis Results
                </CardTitle>
                <CardDescription>
                  Claude AI analysis of your project data and calculations
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[400px]">
                  <div className="whitespace-pre-wrap text-sm leading-relaxed">
                    {aiAnalysis}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          ) : (
            <div className="flex items-center justify-center py-8">
              <AlertCircle className="h-8 w-8 text-yellow-500" />
              <span className="ml-3 text-lg">Click a button above to start AI analysis</span>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}