import { useState } from 'react';
import { Bot, BarChart3, Zap, Sparkles } from 'lucide-react';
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
  const { toast } = useToast();
  
  const handleDisabledAction = () => {
    toast({
      title: "Analysis Disabled",
      description: "Insights analysis is currently disabled.",
      variant: "default",
    });
  };

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <Bot className="h-5 w-5 mr-2 text-muted-foreground" />
            {props.title}
          </DialogTitle>
          <div className="flex gap-3 mt-3">
            <Button 
              onClick={handleDisabledAction} 
              disabled
              variant="outline" 
              size="sm" 
              className="flex items-center gap-2 border-border opacity-50 cursor-not-allowed"
            >
              <BarChart3 className="w-4 h-4" />
              {props.analysisButtonText}
            </Button>
            <Button 
              onClick={handleDisabledAction} 
              disabled
              size="sm" 
              className="flex items-center gap-2 bg-muted text-muted-foreground opacity-50 cursor-not-allowed"
            >
              <Zap className="w-4 h-4" />
              Generate Report
            </Button>
            {props.showChatButton && (
              <Button 
                onClick={handleDisabledAction} 
                disabled
                variant="outline" 
                size="sm" 
                className="flex items-center gap-2 border-border opacity-50 cursor-not-allowed"
              >
                <Sparkles className="w-4 h-4" />
                Chat
              </Button>
            )}
          </div>
        </DialogHeader>
        
        <div className="p-4 bg-muted/50 rounded text-muted-foreground text-center">
          Insights analysis is currently disabled.
        </div>
        
        {props.children}
      </DialogContent>
    </Dialog>
  );
}