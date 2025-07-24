
import React from 'react';
import { ReusableAIAnalysisDialog } from './reusable-ai-analysis-dialog';
import { useAIAnalysis } from '../hooks/use-ai-analysis';
import { AIChatInterface } from './ai-chat-interface';

interface AIAnalysisWrapperProps {
  projectId: number;
  pageType: string;
  pageName: string;
  trigger: React.ReactNode;
  showChatOption?: boolean;
}

export function AIAnalysisWrapper({
  projectId,
  pageType,
  pageName,
  trigger,
  showChatOption = false
}: AIAnalysisWrapperProps) {
  const {
    loading,
    error,
    analysisResult,
    showAIDialog,
    showAIChat,
    runPageSpecificAnalysis,
    runCompleteApplicationAnalysis,
    openAIDialog,
    closeAIDialog,
    openAIChat,
    closeAIChat,
    setShowAIDialog,
    setShowAIChat
  } = useAIAnalysis({ projectId, pageType });

  const triggerElement = React.cloneElement(trigger as React.ReactElement, {
    onClick: openAIDialog
  });

  return (
    <>
      {triggerElement}
      
      <ReusableAIAnalysisDialog
        open={showAIDialog}
        onOpenChange={setShowAIDialog}
        title={`AI ${pageName} Analysis`}
        pageSpecificAnalysisLabel={`${pageName} Analysis`}
        onPageSpecificAnalysis={runPageSpecificAnalysis}
        onCompleteApplicationAnalysis={runCompleteApplicationAnalysis}
        onChatWithAI={showChatOption ? openAIChat : undefined}
        loading={loading}
        error={error}
        analysisResult={analysisResult}
        showChat={showChatOption}
      />

      {showChatOption && (
        <AIChatInterface
          open={showAIChat}
          onOpenChange={setShowAIChat}
          projectId={projectId}
          context={`${pageName} page analysis`}
        />
      )}
    </>
  );
}
