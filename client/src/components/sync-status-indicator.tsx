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
        {/* Sync Status Indicator - uses semantic design tokens */}
        <div className="flex items-center space-x-2 bg-card rounded-full px-3 py-2 shadow-lg border border-border">
          <div className={cn(
            "status-dot",
            isConnected ? "status-dot-success" : "status-dot-error"
          )} />
          {isConnected ? (
            <Wifi className="icon-sm icon-success" />
          ) : (
            <WifiOff className="icon-sm icon-error" />
          )}
          <span className="text-xs font-medium text-foreground">
            {isConnected ? 'Synced' : 'Offline'}
          </span>
        </div>

        {/* AI Validation Button - uses semantic design tokens */}
        <Button
          onClick={handleAIValidation}
          disabled={isValidating || !project}
          className={cn(
            "rounded-full w-12 h-12 p-0 shadow-lg transition-all duration-200 hover:scale-110",
            "bg-primary hover:bg-primary/90 text-primary-foreground border-2 border-primary/40"
          )}
          title="Run AI Validation"
        >
          {isValidating ? (
            <Loader2 className="icon-md animate-spin" />
          ) : (
            <Bot className="icon-md" />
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