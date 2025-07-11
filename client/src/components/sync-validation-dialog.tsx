import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2, XCircle, AlertCircle, Bot, PlayCircle, RefreshCw } from 'lucide-react';
import { SyncValidationAgent } from '@/lib/sync-validation-agent';
import { Project, Task } from '@/shared/schema';

interface SyncValidationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  project: Project;
  tasks: Task[];
}

interface ValidationReport {
  timestamp: string;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  results: Array<{
    component: string;
    test: string;
    passed: boolean;
    expected: any;
    actual: any;
    message: string;
    severity: 'critical' | 'warning' | 'info';
  }>;
  summary: string;
  aiAnalysis?: string;
  visualAnalysis?: string;
  crossPageConsistency?: string;
}

export function SyncValidationDialog({ open, onOpenChange, project, tasks }: SyncValidationDialogProps) {
  const [isRunning, setIsRunning] = useState(false);
  const [report, setReport] = useState<ValidationReport | null>(null);

  const runValidation = async () => {
    setIsRunning(true);
    try {
      // Get current page from URL
      const currentPage = window.location.pathname.split('/')[1] || 'dashboard';
      const agent = new SyncValidationAgent(project, tasks, currentPage);
      const validationReport = await agent.validateEntireSystem();
      setReport(validationReport);
    } catch (error) {
      console.error('Validation failed:', error);
    } finally {
      setIsRunning(false);
    }
  };

  const getStatusIcon = (passed: boolean) => {
    return passed ? (
      <CheckCircle2 className="h-4 w-4 text-green-500" />
    ) : (
      <XCircle className="h-4 w-4 text-red-500" />
    );
  };

  const getSeverityIcon = (severity: 'critical' | 'warning' | 'info') => {
    switch (severity) {
      case 'critical':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'warning':
        return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      case 'info':
        return <CheckCircle2 className="h-4 w-4 text-blue-500" />;
    }
  };

  const getStatusColor = (passed: boolean) => {
    return passed ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200';
  };

  const getSeverityColor = (severity: 'critical' | 'warning' | 'info') => {
    switch (severity) {
      case 'critical':
        return 'bg-red-50 text-red-700 border-red-200';
      case 'warning':
        return 'bg-yellow-50 text-yellow-700 border-yellow-200';
      case 'info':
        return 'bg-blue-50 text-blue-700 border-blue-200';
    }
  };

  const groupedResults = report?.results.reduce((acc, result) => {
    if (!acc[result.component]) {
      acc[result.component] = [];
    }
    acc[result.component].push(result);
    return acc;
  }, {} as Record<string, typeof report.results>) || {};

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-blue-500" />
            AI Synchronization Validation Agent
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 flex flex-col gap-4">
          {/* Control Panel */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button
                onClick={runValidation}
                disabled={isRunning}
                className="flex items-center gap-2"
              >
                {isRunning ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Running Validation...
                  </>
                ) : (
                  <>
                    <PlayCircle className="h-4 w-4" />
                    Run Complete System Check
                  </>
                )}
              </Button>
              
              {report && (
                <Badge variant="outline" className="text-muted-foreground">
                  Last run: {new Date(report.timestamp).toLocaleTimeString()}
                </Badge>
              )}
            </div>

            {report && (
              <div className="flex items-center gap-2">
                <Badge className={getStatusColor(report.failedTests === 0)}>
                  {report.passedTests}/{report.totalTests} tests passed
                </Badge>
              </div>
            )}
          </div>

          {/* Summary */}
          {report && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {report.failedTests === 0 ? (
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  ) : (
                    <AlertCircle className="h-5 w-5 text-yellow-500" />
                  )}
                  Validation Summary
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  {report.summary}
                </p>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="p-3 bg-blue-50 rounded-lg">
                    <div className="text-2xl font-bold text-blue-600">{report.totalTests}</div>
                    <div className="text-sm text-blue-600">Total Tests</div>
                  </div>
                  <div className="p-3 bg-green-50 rounded-lg">
                    <div className="text-2xl font-bold text-green-600">{report.passedTests}</div>
                    <div className="text-sm text-green-600">Passed</div>
                  </div>
                  <div className="p-3 bg-red-50 rounded-lg">
                    <div className="text-2xl font-bold text-red-600">{report.failedTests}</div>
                    <div className="text-sm text-red-600">Failed</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Detailed Results */}
          {report && (
            <Card className="flex-1">
              <CardHeader>
                <CardTitle>Detailed Test Results</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="max-h-[400px] overflow-y-auto">
                  <div className="space-y-6">
                    {Object.entries(groupedResults).map(([component, results]) => (
                      <div key={component} className="space-y-2">
                        <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">
                          {component}
                        </h4>
                        <div className="space-y-2">
                          {results.map((result, index) => (
                            <div
                              key={index}
                              className={`p-3 rounded-lg border ${
                                result.passed
                                  ? 'bg-green-50 border-green-200'
                                  : 'bg-red-50 border-red-200'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  {getStatusIcon(result.passed)}
                                  <span className="font-medium text-sm">{result.test}</span>
                                </div>
                                <Badge 
                                  variant={result.passed ? 'default' : 'destructive'}
                                  className="text-xs"
                                >
                                  {result.passed ? 'PASS' : 'FAIL'}
                                </Badge>
                              </div>
                              
                              <p className="text-sm text-muted-foreground mt-1">
                                {result.message}
                              </p>
                              
                              {!result.passed && (
                                <div className="mt-2 text-xs space-y-1">
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">Expected:</span>
                                    <span className="font-mono">{String(result.expected)}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">Actual:</span>
                                    <span className="font-mono">{String(result.actual)}</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* AI Analysis Results */}
          {report && report.aiAnalysis && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bot className="h-5 w-5 text-purple-500" />
                  Claude AI Analysis
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="prose prose-sm max-w-none">
                  <div className="whitespace-pre-wrap text-sm text-muted-foreground">
                    {report.aiAnalysis}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Visual Analysis */}
          {report && report.visualAnalysis && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-orange-500" />
                  Visual Consistency Analysis
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="prose prose-sm max-w-none">
                  <div className="whitespace-pre-wrap text-sm text-muted-foreground">
                    {report.visualAnalysis}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Cross-Page Consistency */}
          {report && report.crossPageConsistency && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                  Cross-Page Consistency
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="prose prose-sm max-w-none">
                  <div className="whitespace-pre-wrap text-sm text-muted-foreground">
                    {report.crossPageConsistency}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Loading State */}
          {isRunning && (
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-center space-y-2">
                  <div className="text-center">
                    <RefreshCw className="h-8 w-8 animate-spin text-blue-500 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">
                      AI Agent is running comprehensive validation...
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Testing all components, calculations, and synchronization
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Initial State */}
          {!report && !isRunning && (
            <Card>
              <CardContent className="p-6">
                <div className="text-center space-y-2">
                  <Bot className="h-12 w-12 text-blue-500 mx-auto mb-4" />
                  <h3 className="font-medium">Ready to Validate Your Dashboard</h3>
                  <p className="text-sm text-muted-foreground">
                    The AI agent will automatically test every component, calculation, and metric
                    across your entire dashboard to ensure perfect synchronization.
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-4 text-xs text-muted-foreground">
                    <div>
                      <h4 className="font-medium mb-1">Tests Include:</h4>
                      <ul className="space-y-1">
                        <li>• Earned Value Calculations</li>
                        <li>• Health Card Metrics</li>
                        <li>• Cash Flow Analysis</li>
                        <li>• Schedule Analysis</li>
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-medium mb-1">Validation Checks:</h4>
                      <ul className="space-y-1">
                        <li>• Cross-component consistency</li>
                        <li>• Real-time synchronization</li>
                        <li>• Step-by-step calculations</li>
                        <li>• Data integrity</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}