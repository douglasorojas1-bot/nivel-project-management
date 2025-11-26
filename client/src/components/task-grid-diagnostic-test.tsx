import { useState, useEffect } from "react";
import { Task } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { calculateTaskStatus } from '@/lib/task-status';
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";

interface TaskGridDiagnosticTestProps {
  projectId?: number;
}

export function TaskGridDiagnosticTest({ projectId = 1 }: TaskGridDiagnosticTestProps) {
  const [testResults, setTestResults] = useState<string[]>([]);
  
  // Get fresh data from store
  const { tasks: projectTasks } = useUnifiedProjectData(projectId);

  // Run the 4-step diagnostic test that you provided
  const runDiagnosticTest = () => {
    const results: string[] = [];
    
    results.push("🔍 TASK GRID DIAGNOSTIC TEST - STARTING");
    results.push("==========================================");

    // Find Demolition task
    const demoTask = projectTasks?.find(t => t.id === 2);
    if (!demoTask) {
      results.push("❌ ERROR: Could not find Demolition task (ID: 2)");
      setTestResults(results);
      return;
    }

    // TEST 1: Is the row re-rendering at all?
    results.push("");
    results.push("📝 TEST 1: Row Re-rendering Check");
    results.push("=================================");
    
    try {
      const demoRow = document.querySelector('[data-task-id="2"]');
      if (demoRow) {
        results.push("✅ Found Demolition row in DOM");
        
        // Force React to re-render just the Demolition row
        demoRow.classList.add('flash-test');
        setTimeout(() => {
          demoRow.classList.remove('flash-test');
          results.push("✅ Flash test completed - row should have flashed");
        }, 500);
        
        results.push("🎯 Expected: Row flashes (adds class, removes it)");
        results.push("❓ If no flash → Grid library virtualizing, need gridRef.current?.api.redrawRows()");
      } else {
        results.push("❌ ERROR: Demolition row [data-task-id='2'] not found in DOM");
        results.push("🔧 FIX: Component not rendering with data-task-id attributes");
      }
    } catch (error) {
      results.push(`❌ TEST 1 ERROR: ${error}`);
    }

    // TEST 2: Does JSX still think Demolition is blue?
    results.push("");
    results.push("📝 TEST 2: JSX Status Check");
    results.push("===========================");
    
    try {
      const currentStatus = calculateTaskStatus(demoTask, new Date());
      results.push(`👉 currentStatus (inside render) = "${currentStatus}"`);
      results.push("🎯 Expected: 'at-risk'");
      
      if (currentStatus === 'at-risk') {
        results.push("✅ Status calculation correct");
      } else {
        results.push("❌ Status calculation wrong - tasks prop is stale");
        results.push("🔧 FIX: Replace every activities.… reference with projectTasks.… in component");
      }
    } catch (error) {
      results.push(`❌ TEST 2 ERROR: ${error}`);
    }

    // TEST 3: Is the right CSS class getting built?
    results.push("");
    results.push("📝 TEST 3: CSS Class Generation");
    results.push("===============================");
    
    try {
      const st = calculateTaskStatus(demoTask, new Date());
      const demoStatusColor = (() => {
        switch (st) {
          case 'complete': return 'bg-green-500 border-green-600';
          case 'active':   return 'bg-blue-500 border-blue-600';
          case 'at-risk':  return 'bg-red-500 border-red-600';
          default:         return 'bg-gray-400 border-gray-500';
        }
      })();
      
      results.push(`🎨 Expected class = "${demoStatusColor}"`);
      
      // Check DOM for actual class
      const domElement = document.querySelector('[data-task-id="2"] .border');
      const actualClass = domElement?.className || "NOT FOUND";
      results.push(`🔍 Actual DOM class = "${actualClass}"`);
      
      if (actualClass.includes('bg-red-500') && actualClass.includes('border-red-600')) {
        results.push("✅ CSS classes match - colors are correct");
      } else {
        results.push("❌ CSS class mismatch - cached currentStatus value");
        results.push("🔧 FIX: Ensure key={`${task.id}-${currentStatus}`} on row/badge for React teardown");
      }
    } catch (error) {
      results.push(`❌ TEST 3 ERROR: ${error}`);
    }

    // TEST 4: Does the grid ever redraw after store update?
    results.push("");
    results.push("📝 TEST 4: Grid Redraw Check");
    results.push("============================");
    results.push("🔧 Manual Test: Run this in console after updateTask() mutation:");
    results.push("   gridRef.current?.api.redrawRows();   // AG-Grid");
    results.push("   // OR");
    results.push("   tableRef.invalidateRows();           // TanStack");
    results.push("🎯 If row turns red after that call → need API call after mutations");

    results.push("");
    results.push("🏁 DIAGNOSTIC TEST COMPLETE");
    results.push("============================");

    setTestResults(results);
  };

  // Auto-run diagnostic on component mount
  useEffect(() => {
    if (projectTasks && projectTasks.length > 0) {
      // Wait for DOM to settle
      setTimeout(runDiagnosticTest, 1000);
    }
  }, [projectTasks]);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          🔍 Task Grid Diagnostic Test
          <Badge variant="outline">React Re-render Debug</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Button onClick={runDiagnosticTest} size="sm">
            Run Diagnostic Test
          </Button>
          <Button 
            onClick={() => setTestResults([])} 
            variant="outline" 
            size="sm">
            Clear Results
          </Button>
        </div>
        
        {testResults.length > 0 && (
          <div className="bg-black text-green-400 p-4 rounded-lg font-mono text-xs space-y-1 max-h-96 overflow-y-auto">
            {testResults.map((line, index) => (
              <div key={index}>{line}</div>
            ))}
          </div>
        )}

        {projectTasks && (
          <div className="mt-4 text-sm text-muted-foreground">
            <div>Project Activities Loaded: {projectTasks.length}</div>
            <div>Demolition Activity Found: {projectTasks.find(t => t.id === 2) ? "✅ Yes" : "❌ No"}</div>
            {projectTasks.find(t => t.id === 2) && (
              <div>Current Status: {calculateTaskStatus(projectTasks.find(t => t.id === 2)!, new Date())}</div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}