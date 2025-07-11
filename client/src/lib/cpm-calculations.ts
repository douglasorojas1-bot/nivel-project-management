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
  // Convert tasks to CPMTasks with initial values
  const cpmTasks: CPMTask[] = tasks.map(task => ({
    ...task,
    es: 0,
    ef: 0,
    ls: Infinity,
    lf: Infinity,
    float: 0,
    duration: getTaskDuration(task),
    isCritical: false
  }));

  // Create a map for quick access
  const taskMap = new Map<number, CPMTask>(cpmTasks.map(t => [t.id, t]));

  // --- FORWARD PASS ---
  // Calculate Early Start (ES) and Early Finish (EF)
  cpmTasks.forEach(task => {
    // Get dependencies
    const dependencies = task.dependencies ? 
      task.dependencies.split(',').map(d => parseInt(d.trim())).filter(id => !isNaN(id)) : 
      [];
    
    // Find predecessor tasks
    const predecessors = dependencies
      .map(id => taskMap.get(id))
      .filter(p => p !== undefined) as CPMTask[];
    
    // ES = max(EF of all predecessors)
    if (predecessors.length === 0) {
      task.es = 0; // Start tasks have ES = 0
    } else {
      task.es = Math.max(...predecessors.map(p => p.ef));
    }
    
    // EF = ES + Duration
    task.ef = task.es + task.duration;
  });

  // --- BACKWARD PASS ---
  // Calculate Late Start (LS) and Late Finish (LF)
  
  // Find project end time (max EF)
  const projectFinishTime = Math.max(...cpmTasks.map(t => t.ef));
  
  // Initialize LF for tasks with no successors
  cpmTasks.forEach(task => {
    // Find tasks that depend on this task
    const successors = cpmTasks.filter(t => {
      const deps = t.dependencies ? 
        t.dependencies.split(',').map(d => parseInt(d.trim())).filter(id => !isNaN(id)) : 
        [];
      return deps.includes(task.id);
    });
    
    if (successors.length === 0) {
      task.lf = projectFinishTime; // End tasks have LF = project finish time
    }
  });

  // Iterate in reverse order for backward pass
  [...cpmTasks].reverse().forEach(task => {
    // Find successors
    const successors = cpmTasks.filter(t => {
      const deps = t.dependencies ? 
        t.dependencies.split(',').map(d => parseInt(d.trim())).filter(id => !isNaN(id)) : 
        [];
      return deps.includes(task.id);
    });
    
    if (successors.length > 0) {
      // LF = min(LS of all successors)
      task.lf = Math.min(...successors.map(s => s.ls));
    }
    
    // LS = LF - Duration
    task.ls = task.lf - task.duration;
  });

  // --- CALCULATE FLOAT AND CRITICAL PATH ---
  cpmTasks.forEach(task => {
    // Total Float = LS - ES (or LF - EF)
    task.float = task.ls - task.es;
    
    // Critical tasks have zero float
    task.isCritical = Math.abs(task.float) < 0.001; // Use small epsilon for floating point comparison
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