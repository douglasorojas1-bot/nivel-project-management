import { useState } from 'react';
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
  aiLoading: boolean;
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
    try {
      const data = await runFn();
      setResult(data);
      toast({
        title: "Analysis Complete",
        description: "AI analysis finished successfully",
        variant: "default"
      });
    } catch (error) {
      console.error('Analysis error:', error);
      toast({
        title: "Analysis Error",
        description: "AI analysis failed. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Agent Tweak: API for external agents to query AI
  const agentQuery = async (query: string) => {
    try {
      const res = await fetch('/api/ai/agent-query', { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }) 
      });
      return await res.json();
    } catch (error) {
      console.error('Agent query error:', error);
      throw error;
    }
  };

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <Bot className="h-5 w-5 mr-2 text-purple-600" />
            {props.title}
          </DialogTitle>
          <div className="flex gap-3 mt-3">
            <Button 
              onClick={() => handleAnalysis(props.runAIValidation)} 
              disabled={props.aiLoading || isLoading} 
              variant="outline" 
              size="sm" 
              className="flex items-center gap-2 border-purple-200 hover:border-purple-300"
            >
              {(props.aiLoading || isLoading) ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <BarChart3 className="w-4 h-4" />
              )}
              {props.analysisButtonText}
            </Button>
            <Button 
              onClick={() => handleAnalysis(props.runCompleteApplicationAnalysis)} 
              disabled={props.aiLoading || isLoading} 
              size="sm" 
              className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white"
            >
              {(props.aiLoading || isLoading) ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Zap className="w-4 h-4" />
              )}
              Complete App Analysis
            </Button>
            {props.showChatButton && (
              <Button 
                onClick={props.onChatClick} 
                variant="outline" 
                size="sm" 
                className="flex items-center gap-2 border-purple-200 hover:border-purple-300"
              >
                <Sparkles className="w-4 h-4 text-purple-600" />
                Chat with AI
              </Button>
            )}
          </div>
        </DialogHeader>
        
        {(props.aiLoading || isLoading) && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
            <span className="ml-3 text-lg">Grok AI is analyzing your project...</span>
          </div>
        )}
        
        {result && (
          <div className="p-4 bg-purple-50 rounded-lg mx-6 mb-4">
            <pre className="whitespace-pre-wrap text-sm text-gray-900 font-medium leading-relaxed">
              {result}
            </pre>
          </div>
        )}
        
        {props.children}
      </DialogContent>
    </Dialog>
  );
}