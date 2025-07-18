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
  aiLoading: boolean;
  showChatButton?: boolean;
  onChatClick?: () => void;
  children?: React.ReactNode;
}

export function AIAnalysisDialog(props: AIAnalysisDialogProps) {
  const [result, setResult] = useState('');
  const handleAnalysis = async (runFn: () => Promise<string>) => {
    props.aiLoading = true; // Simulate loading
    const data = await runFn();
    setResult(data);
    props.aiLoading = false;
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
              disabled={props.aiLoading} 
              variant="outline" 
              size="sm" 
              className="flex items-center gap-2 border-purple-200 hover:border-purple-300"
            >
              <BarChart3 className="w-4 h-4" />
              {props.analysisButtonText}
            </Button>
            <Button 
              onClick={() => handleAnalysis(props.runCompleteApplicationAnalysis)} 
              disabled={props.aiLoading} 
              size="sm" 
              className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white"
            >
              <Zap className="w-4 h-4" />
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
        
        {result && <p className="p-4 bg-purple-50 rounded">{result}</p>}
        
        {props.children}
      </DialogContent>
    </Dialog>
  );
}