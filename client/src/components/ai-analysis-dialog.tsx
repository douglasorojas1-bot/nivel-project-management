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
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  
  const handleAnalysis = async (runFn: () => Promise<string>) => {
    setIsLoading(true);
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
      setIsLoading(false);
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
              onClick={() => handleAnalysis(props.runAIValidation)} 
              disabled={isLoading} 
              variant="outline" 
              size="sm" 
              className="flex items-center gap-2 border-border hover:border-primary/50"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <BarChart3 className="w-4 h-4" />}
              {isLoading ? 'Analyzing...' : props.analysisButtonText}
            </Button>
            <Button 
              onClick={() => handleAnalysis(props.runCompleteApplicationAnalysis)} 
              disabled={isLoading} 
              size="sm" 
              className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Zap className="w-4 h-4" />}
              {isLoading ? 'Generating...' : 'Generate Report'}
            </Button>
            {props.showChatButton && (
              <Button 
                onClick={props.onChatClick} 
                disabled={isLoading}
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
        
        {isLoading && (
          <div className="p-4 bg-primary/10 rounded flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span className="text-primary">Grok AI is analyzing your project...</span>
          </div>
        )}
        {result && !isLoading && <p className="p-4 bg-primary/10 rounded whitespace-pre-wrap">{result}</p>}
        
        {props.children}
      </DialogContent>
    </Dialog>
  );
}