import { useState } from 'react';
import { ErrorBoundary, AIErrorFallback } from './error-boundary';
import { Bot, BarChart3, Zap, Sparkles, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';

interface AIAnalysisDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  analysisButtonText: string;
  runAIValidation: () => Promise<string>; // Returns AI result
  runCompleteApplicationAnalysis: () => Promise<string>;
  // Loading state managed internally - no external props needed
  showChatButton?: boolean;
  onChatClick?: () => void;
  children?: React.ReactNode;
}

export function AIAnalysisDialog(props: AIAnalysisDialogProps) {
  const [result, setResult] = useState('');
  const [isPageAnalysisLoading, setIsPageAnalysisLoading] = useState(false);
  const [isReportLoading, setIsReportLoading] = useState(false);
  const { toast } = useToast();
  
  const handleAnalysis = async (runFn: () => Promise<string>, loadingType: 'page' | 'report') => {
    const setLoading = loadingType === 'page' ? setIsPageAnalysisLoading : setIsReportLoading;
    setLoading(true);
    setResult('');
    try {
      const data = await runFn();
      setResult(data);
      toast({
        title: "Analysis Complete",
        description: "AI analysis completed successfully",
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Analysis failed. Please try again.';
      setResult(errorMessage);
      toast({
        title: "Analysis Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Agent Tweak: Simplified API for external agents to query AI per Step 1 specification
  const agentQuery = async (query: string) => {
    try {
      const res = await fetch('/api/ai/agent-query', { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }) 
      });
      if (!res.ok) throw new Error(`Agent query failed: ${res.status}`);
      return await res.json();
    } catch (error) {
      console.error('Agent query error:', error);
      throw new Error('Failed to query AI agent. Please try again.');
    }
  };

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <Bot className="h-5 w-5 mr-2 text-primary" />
            {props.title}
          </DialogTitle>
          <div className="flex gap-3 mt-3">
            <Button 
              onClick={() => handleAnalysis(props.runAIValidation, 'page')} 
              disabled={isPageAnalysisLoading || isReportLoading} 
              variant="outline" 
              size="sm" 
              className="flex items-center gap-2 border-border hover:border-primary/50"
            >
              {isPageAnalysisLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <BarChart3 className="w-4 h-4" />}
              {isPageAnalysisLoading ? 'Analyzing...' : props.analysisButtonText}
            </Button>
            <Button 
              onClick={() => handleAnalysis(props.runCompleteApplicationAnalysis, 'report')} 
              disabled={isPageAnalysisLoading || isReportLoading} 
              size="sm" 
              className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              {isReportLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Zap className="w-4 h-4" />}
              {isReportLoading ? 'Generating...' : 'Generate Report'}
            </Button>
            {props.showChatButton && (
              <Button 
                onClick={props.onChatClick} 
                disabled={isPageAnalysisLoading || isReportLoading}
                variant="outline" 
                size="sm" 
                className="flex items-center gap-2 border-border hover:border-primary/50"
              >
                <Sparkles className="w-4 h-4 text-primary" />
                Chat with AI
              </Button>
            )}
          </div>
        </DialogHeader>
        
        {(isPageAnalysisLoading || isReportLoading) && (
          <div className="p-4 bg-primary/10 rounded flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span className="text-primary">Grok AI is analyzing your project...</span>
          </div>
        )}
        {result && !isPageAnalysisLoading && !isReportLoading && <p className="p-4 bg-primary/10 rounded whitespace-pre-wrap">{result}</p>}
        
        {props.children}
      </DialogContent>
    </Dialog>
  );
}