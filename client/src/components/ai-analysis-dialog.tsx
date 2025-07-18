import { useState } from 'react';
import { Bot, BarChart3, Zap, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface AIAnalysisDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  analysisButtonText: string;
  runAIValidation: () => Promise<string>; // Returns AI result
  runCompleteApplicationAnalysis: () => Promise<string>;
  aiLoading?: boolean; // Optional since we use internal loading state
  showChatButton?: boolean;
  onChatClick?: () => void;
  children?: React.ReactNode;
}

export function AIAnalysisDialog(props: AIAnalysisDialogProps) {
  const [result, setResult] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const handleAnalysis = async (runFn: () => Promise<string>) => {
    setIsLoading(true);
    setResult('');
    try {
      const data = await runFn();
      setResult(data);
    } catch (error) {
      setResult('Analysis failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Agent Tweak: Simplified API for external agents to query AI per Step 1 specification
  const agentQuery = async (query: string) => {
    const res = await fetch('/api/ai/agent-query', { 
      method: 'POST', 
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }) 
    });
    return await res.json();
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
              disabled={isLoading} 
              variant="outline" 
              size="sm" 
              className="flex items-center gap-2 border-purple-200 hover:border-purple-300"
            >
              <BarChart3 className="w-4 h-4" />
              {isLoading ? 'Analyzing...' : props.analysisButtonText}
            </Button>
            <Button 
              onClick={() => handleAnalysis(props.runCompleteApplicationAnalysis)} 
              disabled={isLoading} 
              size="sm" 
              className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white"
            >
              <Zap className="w-4 h-4" />
              {isLoading ? 'Analyzing...' : 'Complete App Analysis'}
            </Button>
            {props.showChatButton && (
              <Button 
                onClick={props.onChatClick} 
                variant="outline" 
                size="sm" 
                className="flex items-center gap-2 border-blue-200 hover:border-blue-300"
              >
                <Sparkles className="w-4 h-4 text-purple-600" />
                Chat with AI
              </Button>
            )}
          </div>
        </DialogHeader>
        
        {isLoading && (
          <div className="p-4 bg-blue-50 rounded flex items-center gap-2">
            <div className="animate-spin w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full"></div>
            <span className="text-blue-800">Grok AI is analyzing your project...</span>
          </div>
        )}
        {result && !isLoading && <p className="p-4 bg-purple-50 rounded whitespace-pre-wrap">{result}</p>}
        
        {props.children}
      </DialogContent>
    </Dialog>
  );
}