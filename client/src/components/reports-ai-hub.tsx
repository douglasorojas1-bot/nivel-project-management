import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Sparkles, TrendingUp, AlertTriangle, Target, FileText, ChevronDown } from 'lucide-react';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';

interface ReportsAIHubProps {
  onAnalyze: (type: 'variance' | 'recovery' | 'forecast' | 'executive') => void;
  isAnalyzing?: boolean;
  projectName: string;
}

export function ReportsAIHub({ onAnalyze, isAnalyzing = false, projectName }: ReportsAIHubProps) {
  const { toast } = useToast();

  const handleAnalysis = (type: 'variance' | 'recovery' | 'forecast' | 'executive') => {
    toast({
      title: "Insights Analysis Started",
      description: `Generating ${type} analysis for ${projectName}...`,
    });
    onAnalyze(type);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          disabled={isAnalyzing}
          className="rounded-full px-6 py-2 border hover:scale-105 transition-all duration-200 font-medium"
          style={{backgroundColor: '#001F3F', color: '#FFFFFF', borderColor: '#001F3F'}}
        >
          <Sparkles className="mr-2 h-4 w-4" />
          Insights Hub
          <ChevronDown className="ml-2 h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>Insights Analysis Options</DropdownMenuLabel>
        <DropdownMenuSeparator />
        
        <DropdownMenuItem onClick={() => handleAnalysis('executive')}>
          <FileText className="mr-2 h-4 w-4 text-blue-600" />
          <div>
            <div className="font-medium">Executive Summary</div>
            <div className="text-xs text-muted-foreground">Quick insights for stakeholders</div>
          </div>
        </DropdownMenuItem>
        
        <DropdownMenuItem onClick={() => handleAnalysis('variance')}>
          <AlertTriangle className="mr-2 h-4 w-4 text-orange-600" />
          <div>
            <div className="font-medium">Variance Analysis</div>
            <div className="text-xs text-muted-foreground">Schedule & cost deviations</div>
          </div>
        </DropdownMenuItem>
        
        <DropdownMenuItem onClick={() => handleAnalysis('recovery')}>
          <Target className="mr-2 h-4 w-4 text-green-600" />
          <div>
            <div className="font-medium">Recovery Plan</div>
            <div className="text-xs text-muted-foreground">Get back on track strategies</div>
          </div>
        </DropdownMenuItem>
        
        <DropdownMenuItem onClick={() => handleAnalysis('forecast')}>
          <TrendingUp className="mr-2 h-4 w-4 text-purple-600" />
          <div>
            <div className="font-medium">Predictive Forecast</div>
            <div className="text-xs text-muted-foreground">Future performance projections</div>
          </div>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}