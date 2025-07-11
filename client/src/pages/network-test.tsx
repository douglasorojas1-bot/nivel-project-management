import { useEffect, useRef } from 'react';
import { Network, DataSet } from 'vis-network/standalone';
import { calculateCPM, formatForVisNetwork, networkOptions } from '@/lib/cpm-calculations';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { GitBranch } from 'lucide-react';

// Sample tasks for testing
const sampleTasks = [
  {
    id: 1,
    projectId: 1,
    name: "Permits & Planning",
    description: "Obtain construction permits",
    startDate: "2025-01-14",
    endDate: "2025-02-13",
    baselineStartDate: "2025-01-14",
    baselineEndDate: "2025-02-13",
    dependencies: "",
    estimatedCost: 25000,
    actualCost: 27000,
    progressPercent: 100,
    status: "complete" as const,
    createdAt: "2025-01-14",
    updatedAt: "2025-01-14"
  },
  {
    id: 2,
    projectId: 1,
    name: "Demolition",
    description: "Interior demolition work",
    startDate: "2025-02-14",
    endDate: "2025-03-16",
    baselineStartDate: "2025-02-14",
    baselineEndDate: "2025-03-16",
    dependencies: "1",
    estimatedCost: 60000,
    actualCost: 65000,
    progressPercent: 65,
    status: "active" as const,
    createdAt: "2025-01-14",
    updatedAt: "2025-01-14"
  },
  {
    id: 3,
    projectId: 1,
    name: "Structural Work",
    description: "Structural modifications",
    startDate: "2025-03-17",
    endDate: "2025-04-30",
    baselineStartDate: "2025-03-17",
    baselineEndDate: "2025-04-30",
    dependencies: "2",
    estimatedCost: 120000,
    actualCost: 60000,
    progressPercent: 35,
    status: "active" as const,
    createdAt: "2025-01-14",
    updatedAt: "2025-01-14"
  }
];

export function NetworkTest() {
  const networkContainerRef = useRef<HTMLDivElement>(null);
  const networkRef = useRef<Network | null>(null);

  useEffect(() => {
    console.log('🧪 Network Test - Initializing');
    
    if (networkContainerRef.current) {
      console.log('📦 Container found:', {
        width: networkContainerRef.current.offsetWidth,
        height: networkContainerRef.current.offsetHeight
      });

      // Calculate CPM
      const cpmTasks = calculateCPM(sampleTasks);
      console.log('📊 CPM tasks:', cpmTasks);

      // Format for vis-network
      const { nodes, edges } = formatForVisNetwork(cpmTasks);
      console.log('🔗 Network data:', { nodes, edges });

      // Create network
      const data = {
        nodes: new DataSet(nodes),
        edges: new DataSet(edges)
      };

      networkRef.current = new Network(networkContainerRef.current, data, networkOptions);
      console.log('✅ Network created');

      // Check for canvas
      setTimeout(() => {
        const canvas = networkContainerRef.current?.querySelector('canvas');
        console.log('🎨 Canvas check:', {
          exists: !!canvas,
          dimensions: canvas ? { width: canvas.width, height: canvas.height } : null
        });
      }, 100);
    }

    return () => {
      if (networkRef.current) {
        networkRef.current.destroy();
        networkRef.current = null;
      }
    };
  }, []);

  return (
    <div className="container mx-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GitBranch className="h-5 w-5" />
            Network Diagram Test
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <p className="text-sm text-muted-foreground">
              This is a test page to verify the vis-network diagram is rendering correctly.
            </p>
          </div>
          
          <div 
            ref={networkContainerRef}
            className="border rounded-lg bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800"
            style={{ height: '600px', width: '100%' }}
          />
        </CardContent>
      </Card>
    </div>
  );
}