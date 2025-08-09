"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Bot, Wifi, WifiOff, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SyncValidationDialog } from './sync-validation-dialog';
import { useUnifiedProjectData } from '@/hooks/use-unified-project-data';

export function SyncStatusIndicator() {
  const [isConnected, setIsConnected] = useState(true);
  const [isValidating, setIsValidating] = useState(false);
  const [showValidationDialog, setShowValidationDialog] = useState(false);
  
  // Get project data for validation
  const { project, tasks } = useUnifiedProjectData(1);

  const handleAIValidation = async () => {
    if (!project || !tasks?.length) {
      console.warn('No project data available for AI validation');
      return;
    }

    setIsValidating(true);
    setShowValidationDialog(true);
    
    // Small delay to show loading state
    setTimeout(() => {
      setIsValidating(false);
    }, 1000);
  };

  return (
    <>
      <div className="fixed bottom-4 right-4 z-50 flex items-center space-x-2">
        {/* Sync Status Indicator */}
        <div className="flex items-center space-x-2 bg-card rounded-full px-3 py-2 shadow-lg border border-border">
          <div className={cn(
            "w-2 h-2 rounded-full",
            isConnected ? "bg-green-500" : "bg-red-500"
          )} />
          {isConnected ? (
            <Wifi className="w-4 h-4 text-green-600" />
          ) : (
            <WifiOff className="w-4 h-4 text-red-600" />
          )}
                      <span className="text-xs font-medium text-foreground">
            {isConnected ? 'Synced' : 'Offline'}
          </span>
        </div>

        {/* AI Validation Button */}
        <Button
          onClick={handleAIValidation}
          disabled={isValidating || !project}
          className={cn(
            "rounded-full w-12 h-12 p-0 shadow-lg transition-all duration-200 hover:scale-110",
            "bg-blue-900 hover:bg-blue-950 text-white border-2 border-blue-400"
          )}
          title="Run AI Validation"
        >
          {isValidating ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Bot className="w-5 h-5" />
          )}
        </Button>
      </div>

      {/* AI Validation Dialog */}
      {project && (
        <SyncValidationDialog
          open={showValidationDialog}
          onOpenChange={setShowValidationDialog}
          projectData={{ project: project!, tasks: tasks || [] }}
        />
      )}
    </>
  );
}