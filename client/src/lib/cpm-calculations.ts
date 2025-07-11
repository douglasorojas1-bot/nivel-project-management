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
  // Create nodes with the design from the screenshot
  const nodes = cpmTasks.map(task => {
    // Determine status label and color
    let statusLabel = '';
    let statusColor = '';
    if (task.status === 'complete') {
      statusLabel = 'complete';
      statusColor = '#10b981'; // green
    } else if (task.status === 'active') {
      statusLabel = 'active';
      statusColor = '#3b82f6'; // blue
    } else if (task.status === 'at-risk') {
      statusLabel = 'at-risk';
      statusColor = '#ef4444'; // red
    } else {
      statusLabel = 'scheduled';
      statusColor = '#6b7280'; // gray
    }

    // Create HTML label with proper formatting
    const label = `<div style="text-align: center; padding: 10px;">
      <div style="font-size: 11px; color: ${statusColor}; margin-bottom: 8px;">● Task ${task.id}</div>
      <div style="font-weight: bold; font-size: 13px; margin-bottom: 12px;">${task.name}</div>
      <div style="font-size: 11px; color: #6b7280; margin-bottom: 8px;">Progress: ${task.progressPercent}%</div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 10px;">
        <div>
          <div style="color: #6b7280;">ES</div>
          <div style="font-weight: bold;">${task.es}</div>
        </div>
        <div>
          <div style="color: #6b7280;">Duration</div>
          <div style="font-weight: bold;">${task.duration}</div>
        </div>
        <div>
          <div style="color: #6b7280;">EF</div>
          <div style="font-weight: bold;">${task.ef}</div>
        </div>
        <div>
          <div style="color: #6b7280;">Float</div>
          <div style="font-weight: bold;">${task.float}</div>
        </div>
      </div>
      <div style="margin-top: 8px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 10px;">
        <div>
          <div style="color: #6b7280;">LS</div>
          <div style="font-weight: bold;">${task.ls}</div>
        </div>
        <div>
          <div style="color: #6b7280;">LF</div>
          <div style="font-weight: bold;">${task.lf}</div>
        </div>
      </div>
      <div style="margin-top: 10px; font-size: 10px; color: ${statusColor}; font-weight: bold;">${statusLabel}</div>
    </div>`;

    return {
      id: task.id,
      label: label,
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
      borderWidthSelected: task.isCritical ? 4 : 3,
      font: {
        multi: 'html',
        align: 'center',
        color: '#111827',
        size: 12,
        face: 'Inter, system-ui, sans-serif'
      },
      widthConstraint: { minimum: 200, maximum: 240 },
      heightConstraint: { minimum: 160 },
      margin: 15,
      shadow: {
        enabled: true,
        size: 10,
        x: 2,
        y: 2,
        color: 'rgba(0, 0, 0, 0.1)'
      },
      shapeProperties: {
        borderRadius: 8
      }
    };
  });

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