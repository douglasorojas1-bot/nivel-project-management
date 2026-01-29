
import { useState, useCallback } from 'react';
import { useUnifiedProjectData } from './use-unified-project-data';

interface UseAIAnalysisProps {
  projectId: number;
  pageType: string;
}

export function useAIAnalysis({ projectId, pageType }: UseAIAnalysisProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [showAIDialog, setShowAIDialog] = useState(false);
  const [showAIChat, setShowAIChat] = useState(false);

  const { project, tasks } = useUnifiedProjectData(projectId);

  const runPageSpecificAnalysis = useCallback(async () => {
    if (!project || !tasks) {
      setError('Project data not available');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const endpoint = `/api/ai/validate-${pageType.toLowerCase()}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          project,
          tasks,
          pageType
        }),
      });

      if (!response.ok) {
        throw new Error(`Analysis failed: ${response.statusText}`);
      }

      const result = await response.text();
      setAnalysisResult(result);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Analysis failed';
      setError(errorMessage);
      console.error('Page-specific analysis error:', err); // Keep errors for debugging
    } finally {
      setLoading(false);
    }
  }, [project, tasks, pageType]);

  const runCompleteApplicationAnalysis = useCallback(async () => {
    if (!project || !tasks) {
      setError('Project data not available');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/ai/validate-complete-application', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          project,
          tasks,
          context: `Analysis requested from ${pageType} page`
        }),
      });

      if (!response.ok) {
        throw new Error(`Complete analysis failed: ${response.statusText}`);
      }

      const result = await response.text();
      setAnalysisResult(result);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Complete analysis failed';
      setError(errorMessage);
      console.error('Complete application analysis error:', err);
    } finally {
      setLoading(false);
    }
  }, [project, tasks, pageType]);

  const openAIDialog = useCallback(() => {
    setShowAIDialog(true);
    setError(null);
    setAnalysisResult(null);
  }, []);

  const closeAIDialog = useCallback(() => {
    setShowAIDialog(false);
    setAnalysisResult(null);
    setError(null);
  }, []);

  const openAIChat = useCallback(() => {
    setShowAIChat(true);
  }, []);

  const closeAIChat = useCallback(() => {
    setShowAIChat(false);
  }, []);

  return {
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
  };
}
