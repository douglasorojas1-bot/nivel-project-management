import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { calculateEarnedValue, formatCurrency } from "@/lib/earned-value";
import { TriangleAlert, CheckCircle } from "lucide-react";

interface EarnedValueDashboardProps {
  tasks: Task[];
}

export function EarnedValueDashboard({ tasks }: EarnedValueDashboardProps) {
  const metrics = calculateEarnedValue(tasks);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Earned Value Analysis</CardTitle>
        <p className="text-sm text-gray-500">Integrated project performance tracking - compares planned work, completed work, and actual costs to predict project health</p>
      </CardHeader>
      <CardContent>
        {/* EV Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="text-center p-4 border border-gray-200 rounded-lg">
            <div className="text-sm font-medium text-gray-500">Planned Value (PV)</div>
            <div className="text-2xl font-bold text-blue-600">
              {formatCurrency(metrics.plannedValue)}
            </div>
          </div>
          <div className="text-center p-4 border border-gray-200 rounded-lg">
            <div className="text-sm font-medium text-gray-500">Earned Value (EV)</div>
            <div className="text-2xl font-bold text-green-600">
              {formatCurrency(metrics.earnedValue)}
            </div>
          </div>
          <div className="text-center p-4 border border-gray-200 rounded-lg">
            <div className="text-sm font-medium text-gray-500">Actual Cost (AC)</div>
            <div className="text-2xl font-bold text-red-600">
              {formatCurrency(metrics.actualCost)}
            </div>
          </div>
        </div>

        {/* Performance Indicators */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className={`p-4 border rounded-lg ${
            metrics.schedulePerformanceIndex < 0.9 
              ? 'bg-red-50 border-red-200' 
              : 'bg-green-50 border-green-200'
          }`}>
            <div className="flex items-center">
              {metrics.schedulePerformanceIndex < 0.9 ? (
                <TriangleAlert className="text-red-500 mr-2 h-5 w-5" />
              ) : (
                <CheckCircle className="text-green-500 mr-2 h-5 w-5" />
              )}
              <div className={`text-sm font-medium ${
                metrics.schedulePerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
              }`}>
                Schedule Performance Index
              </div>
            </div>
            <div className={`mt-2 text-2xl font-bold ${
              metrics.schedulePerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
            }`}>
              {metrics.schedulePerformanceIndex.toFixed(2)}
            </div>
            <div className="text-xs text-gray-600">
              {metrics.schedulePerformanceIndex < 0.9 ? 'Behind schedule' : 'On or ahead of schedule'}
            </div>
          </div>

          <div className={`p-4 border rounded-lg ${
            metrics.costPerformanceIndex < 0.9 
              ? 'bg-red-50 border-red-200' 
              : 'bg-green-50 border-green-200'
          }`}>
            <div className="flex items-center">
              {metrics.costPerformanceIndex < 0.9 ? (
                <TriangleAlert className="text-red-500 mr-2 h-5 w-5" />
              ) : (
                <CheckCircle className="text-green-500 mr-2 h-5 w-5" />
              )}
              <div className={`text-sm font-medium ${
                metrics.costPerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
              }`}>
                Cost Performance Index
              </div>
            </div>
            <div className={`mt-2 text-2xl font-bold ${
              metrics.costPerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
            }`}>
              {metrics.costPerformanceIndex.toFixed(2)}
            </div>
            <div className="text-xs text-gray-600">
              {metrics.costPerformanceIndex < 0.9 ? 'Over budget' : 'Under or on budget'}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
