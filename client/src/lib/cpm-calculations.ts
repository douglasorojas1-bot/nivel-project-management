import { Task } from "@shared/schema";

export interface CPMTask extends Task {
  es: number; // Early Start
  ef: number; // Early Finish
  ls: number; // Late Start
  lf: number; // Late Finish
  float: number; // Total Float
  duration: number; // Task duration in days
  isCritical: boolean; // Is on critical path
}

// Calculate task duration in days
export function getTaskDuration(task: Task): number {
  const start = new Date(task.startDate);
  const end = new Date(task.endDate);
  return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

// Main CPM calculation function
export function calculateCPM(tasks: Task[]): CPMTask[] {
  if (!tasks || tasks.length === 0) {
    return [];
  }

  const cpmTasks: CPMTask[] = tasks.map(task => ({
    ...task,
    es: 0,
    ef: 0,
    ls: Infinity,
    lf: Infinity,
    float: 0,
    duration: getTaskDuration(task),
    isCritical: false,
  }));

  const taskMap = new Map<number, CPMTask>(cpmTasks.map(t => [t.id, t]));

  // --- FORWARD PASS (Correctly calculates ES and EF) ---
  cpmTasks.forEach(task => {
    const dependencies = (task.dependencies || "")
      .split(',')
      .map(d => parseInt(d.trim()))
      .filter(id => !isNaN(id));
      
    const predecessors = dependencies
      .map(id => taskMap.get(id))
      .filter((p): p is CPMTask => p !== undefined);

    if (predecessors.length > 0) {
      task.es = Math.max(...predecessors.map(p => p.ef));
    }
    task.ef = task.es + task.duration;
  });

  // --- BACKWARD PASS (Corrected Logic) ---
  const projectFinishTime = Math.max(0, ...cpmTasks.map(t => t.ef));

  // Set initial LF for all tasks to the project finish time
  cpmTasks.forEach(task => (task.lf = projectFinishTime));

  // Iterate backwards through the tasks array
  for (let i = cpmTasks.length - 1; i >= 0; i--) {
    const task = cpmTasks[i];
    
    // Recalculate Late Start based on Late Finish
    task.ls = task.lf - task.duration;

    // Find predecessors and update their Late Finish
    const dependencies = (task.dependencies || "")
      .split(',')
      .map(d => parseInt(d.trim()))
      .filter(id => !isNaN(id));

    dependencies.forEach(depId => {
      const predecessor = taskMap.get(depId);
      if (predecessor) {
        // A predecessor's LF is the minimum of its current LF 
        // and the current task's LS.
        predecessor.lf = Math.min(predecessor.lf, task.ls);
      }
    });
  }

  // --- CALCULATE FLOAT AND CRITICAL PATH ---
  cpmTasks.forEach(task => {
    task.float = task.ls - task.es;
    // Use a small epsilon for floating-point comparison
    task.isCritical = Math.abs(task.float) < 0.01;
  });

  return cpmTasks;
}

// Format CPM data for vis-network
export function formatForVisNetwork(cpmTasks: CPMTask[]) {
  // Create nodes
  const nodes = cpmTasks.map(task => ({
    id: task.id,
    label: `${task.name}\n` +
           `ES: ${task.es} | EF: ${task.ef}\n` +
           `LS: ${task.ls} | LF: ${task.lf}\n` +
           `Float: ${task.float}d | Progress: ${task.progressPercent}%`,
    shape: 'box',
    color: {
      background: task.isCritical ? '#fee2e2' : task.float < 5 ? '#fef3c7' : '#d1fae5',
      border: task.isCritical ? '#dc2626' : task.float < 5 ? '#f59e0b' : '#10b981',
      highlight: {
        background: task.isCritical ? '#fecaca' : task.float < 5 ? '#fed7aa' : '#a7f3d0',
        border: task.isCritical ? '#b91c1c' : task.float < 5 ? '#ea580c' : '#059669'
      }
    },
    borderWidth: task.isCritical ? 3 : 2,
    font: {
      multi: 'html',
      align: 'center',
      color: '#111827',
      size: 12,
      face: 'Inter, system-ui, sans-serif'
    },
    widthConstraint: { minimum: 180, maximum: 220 },
    heightConstraint: { minimum: 80 },
    margin: 10,
    shadow: {
      enabled: true,
      size: 10,
      x: 2,
      y: 2,
      color: 'rgba(0, 0, 0, 0.1)'
    }
  }));

  // Create edges
  const edges: any[] = [];
  cpmTasks.forEach(task => {
    const dependencies = task.dependencies ? 
      task.dependencies.split(',').map(d => parseInt(d.trim())).filter(id => !isNaN(id)) : 
      [];
    
    dependencies.forEach(depId => {
      edges.push({
        from: depId,
        to: task.id,
        arrows: {
          to: {
            enabled: true,
            scaleFactor: 1.2,
            type: 'arrow'
          }
        },
        color: {
          color: task.isCritical ? '#dc2626' : '#6b7280',
          highlight: task.isCritical ? '#b91c1c' : '#4b5563',
          hover: task.isCritical ? '#991b1b' : '#374151'
        },
        width: task.isCritical ? 3 : 2,
        smooth: {
          enabled: true,
          type: 'cubicBezier',
          roundness: 0.5
        },
        hoverWidth: task.isCritical ? 4 : 3
      });
    });
  });

  return { nodes, edges };
}

// Network options for vis-network
export const networkOptions = {
  layout: {
    hierarchical: {
      enabled: true,
      direction: 'LR', // Left to Right
      sortMethod: 'directed',
      nodeSpacing: 200,
      levelSeparation: 300,
      blockShifting: true,
      edgeMinimization: true,
      parentCentralization: true
    }
  },
  physics: {
    enabled: false // Disable physics for clean hierarchical view
  },
  interaction: {
    hover: true,
    tooltipDelay: 200,
    hideEdgesOnDrag: true,
    hideEdgesOnZoom: true
  },
  nodes: {
    shape: 'box',
    font: {
      multi: true
    }
  },
  edges: {
    smooth: {
      type: 'cubicBezier'
    }
  }
};