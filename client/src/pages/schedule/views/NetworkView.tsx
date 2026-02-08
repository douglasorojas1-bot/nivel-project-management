import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Network } from "vis-network/standalone";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CPMTask } from "@/lib/cpm-calculations";
import { Task } from "@shared/schema";
import { GitBranch, Layers, Link2, ZoomIn, ZoomOut, Maximize2 } from "lucide-react";

// ---------------------------------------------------------------------------
// NEW formatting function — does NOT touch the existing formatForVisNetwork.
// ---------------------------------------------------------------------------

function formatForNetworkDiagram(
  cpmTasks: CPMTask[],
  criticalOnly: boolean,
) {
  const filteredTasks = criticalOnly
    ? cpmTasks.filter((t) => t.isCritical)
    : cpmTasks;
  const filteredIds = new Set(filteredTasks.map((t) => t.id));

  const nodes = filteredTasks.map((task) => {
    const isCritical = task.isCritical;
    const label = `<b>${task.name}</b>\nDuration: ${task.duration}d\nFloat: ${task.float}`;

    return {
      id: task.id,
      label,
      shape: "box",
      color: {
        background: isCritical ? "#fee2e2" : "#f0f4ff",
        border: isCritical ? "#dc2626" : "#94a3b8",
        highlight: {
          background: isCritical ? "#fecaca" : "#dbeafe",
          border: isCritical ? "#b91c1c" : "#3b82f6",
        },
      },
      borderWidth: isCritical ? 3 : 2,
      font: {
        multi: "html",
        color: "#1e293b",
        size: 15,
        face: "Inter, system-ui, sans-serif",
        bold: { size: 16, color: "#0f172a" },
      },
      widthConstraint: { minimum: 190, maximum: 260 },
      heightConstraint: { minimum: 55 },
      margin: { top: 12, right: 16, bottom: 12, left: 16 },
      shadow: {
        enabled: true,
        size: 8,
        x: 2,
        y: 3,
        color: "rgba(0,0,0,0.10)",
      },
      shapeProperties: { borderRadius: 6 },
    };
  });

  const edges: Array<Record<string, any>> = [];

  for (const task of filteredTasks) {
    if (!task.dependencies) continue;
    const depIds = task.dependencies
      .split(",")
      .map((d) => parseInt(d.trim()))
      .filter((id) => !isNaN(id) && filteredIds.has(id));

    for (const depId of depIds) {
      const sourceTask = cpmTasks.find((t) => t.id === depId);
      const isCriticalEdge = task.isCritical && !!sourceTask?.isCritical;

      edges.push({
        from: depId,
        to: task.id,
        arrows: { to: { enabled: true, scaleFactor: 1.2, type: "arrow" } },
        color: {
          color: isCriticalEdge ? "#dc2626" : "#64748b",
          highlight: isCriticalEdge ? "#b91c1c" : "#3b82f6",
          hover: isCriticalEdge ? "#991b1b" : "#475569",
          opacity: 1.0,
        },
        width: isCriticalEdge ? 3 : 2,
        smooth: { enabled: true, type: "curvedCW", roundness: 0.2 },
        dashes: isCriticalEdge ? false : [8, 4],
      });
    }
  }

  return { nodes, edges };
}

// ---------------------------------------------------------------------------
// vis-network options — hierarchical LTR
// ---------------------------------------------------------------------------
function buildNetworkOptions(nodeCount: number) {
  const nodeSpacing = nodeCount <= 5 ? 160 : nodeCount <= 15 ? 140 : 120;
  const levelSep = nodeCount <= 5 ? 350 : nodeCount <= 15 ? 300 : 260;

  return {
    layout: {
      hierarchical: {
        enabled: true,
        direction: "LR",
        sortMethod: "directed",
        nodeSpacing,
        levelSeparation: levelSep,
        blockShifting: true,
        edgeMinimization: true,
        parentCentralization: true,
      },
    },
    physics: { enabled: false },
    interaction: {
      hover: true,
      tooltipDelay: 150,
      zoomView: true,
      dragView: true,
      navigationButtons: false,
      keyboard: false,
    },
    nodes: {
      shape: "box",
      font: { multi: "html", size: 15, face: "Inter, system-ui, sans-serif" },
    },
    edges: {
      smooth: { enabled: true, type: "curvedCW", roundness: 0.2 },
    },
  };
}

const MIN_ZOOM = 0.35;
const FIT_MAX_ZOOM = 1.2;

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------
interface NetworkViewProps {
  tasks: Task[];
  cpmTasks: CPMTask[];
  onTaskClick?: (taskId: number) => void;
  /** CSS height for the diagram container. Defaults to "100%". */
  height?: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export default function NetworkView({
  tasks,
  cpmTasks,
  onTaskClick,
  height,
}: NetworkViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const networkRef = useRef<Network | null>(null);
  const [criticalOnly, setCriticalOnly] = useState(false);

  const criticalPathDuration = useMemo(() => {
    const ct = cpmTasks.filter((t) => t.isCritical);
    if (ct.length === 0) return 0;
    return Math.max(...ct.map((t) => t.ef)) - Math.min(...ct.map((t) => t.es));
  }, [cpmTasks]);

  const totalTasks = cpmTasks.length;
  const criticalCount = useMemo(
    () => cpmTasks.filter((t) => t.isCritical).length,
    [cpmTasks],
  );
  const edgeCount = useMemo(() => {
    let count = 0;
    for (const t of cpmTasks) {
      if (!t.dependencies) continue;
      count += t.dependencies
        .split(",")
        .map((d) => parseInt(d.trim()))
        .filter((id) => !isNaN(id)).length;
    }
    return count;
  }, [cpmTasks]);

  const { nodes, edges } = useMemo(
    () => formatForNetworkDiagram(cpmTasks, criticalOnly),
    [cpmTasks, criticalOnly],
  );

  // --------------- vis-network lifecycle ---------------
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (nodes.length === 0) {
      if (networkRef.current) {
        networkRef.current.destroy();
        networkRef.current = null;
      }
      return;
    }

    if (networkRef.current) {
      networkRef.current.destroy();
      networkRef.current = null;
    }

    const options = buildNetworkOptions(nodes.length);
    const network = new Network(
      container,
      { nodes: nodes as any, edges: edges as any },
      options as any,
    );
    networkRef.current = network;

    network.on("zoom", () => {
      if (network.getScale() < MIN_ZOOM) {
        network.moveTo({ scale: MIN_ZOOM });
      }
    });

    if (onTaskClick) {
      network.on("click", (params: any) => {
        if (params.nodes?.length > 0) onTaskClick(params.nodes[0]);
      });
    }

    const timer = setTimeout(() => {
      network.redraw();
      network.fit({
        animation: { duration: 400, easingFunction: "easeInOutQuad" },
        maxZoomLevel: FIT_MAX_ZOOM,
        minZoomLevel: MIN_ZOOM,
      });
    }, 200);

    return () => clearTimeout(timer);
  }, [nodes, edges, onTaskClick]);

  useEffect(() => {
    return () => {
      if (networkRef.current) {
        networkRef.current.destroy();
        networkRef.current = null;
      }
    };
  }, []);

  // --------------- zoom helpers ---------------
  const handleZoomIn = useCallback(() => {
    networkRef.current?.moveTo({
      scale: (networkRef.current.getScale()) * 1.4,
      animation: { duration: 200, easingFunction: "easeInOutQuad" },
    });
  }, []);

  const handleZoomOut = useCallback(() => {
    if (!networkRef.current) return;
    networkRef.current.moveTo({
      scale: Math.max(MIN_ZOOM, networkRef.current.getScale() / 1.4),
      animation: { duration: 200, easingFunction: "easeInOutQuad" },
    });
  }, []);

  const handleFit = useCallback(() => {
    networkRef.current?.fit({
      animation: { duration: 400, easingFunction: "easeInOutQuad" },
      maxZoomLevel: FIT_MAX_ZOOM,
      minZoomLevel: MIN_ZOOM,
    });
  }, []);

  // --------------- empty state ---------------
  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-muted-foreground">
        <Layers className="w-12 h-12 mb-4 opacity-40" />
        <p className="text-lg font-medium">No activities yet</p>
        <p className="text-sm">Add activities to see the network diagram.</p>
      </div>
    );
  }

  const hasDependencies = edgeCount > 0;

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 py-2 flex-wrap shrink-0">
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant={criticalOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setCriticalOnly((v) => !v)}
            className={criticalOnly ? "bg-red-600 hover:bg-red-700 text-white" : ""}
          >
            <GitBranch className="w-4 h-4 mr-1.5" />
            {criticalOnly ? "Critical Path Only" : "Full Network"}
          </Button>

          <Badge variant="secondary" className="text-xs font-normal">
            {criticalOnly ? criticalCount : totalTasks} activities
          </Badge>

          {!criticalOnly && (
            <Badge variant="secondary" className="text-xs font-normal">
              <Link2 className="w-3 h-3 mr-1" />
              {edgeCount} dependencies
            </Badge>
          )}

          {criticalOnly && criticalPathDuration > 0 && (
            <Badge variant="outline" className="text-xs border-red-300 text-red-700 bg-red-50">
              Critical Path: {criticalPathDuration} days
            </Badge>
          )}

          {!hasDependencies && (
            <Badge variant="outline" className="text-xs border-amber-300 text-amber-700 bg-amber-50">
              No dependencies set — add predecessors to see the network
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleZoomIn} title="Zoom in">
            <ZoomIn className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleZoomOut} title="Zoom out">
            <ZoomOut className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleFit} title="Fit to view">
            <Maximize2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Diagram */}
      <div
        ref={containerRef}
        className="flex-1"
        style={{
          width: "100%",
          height: height || undefined,
          minHeight: "400px",
          border: "1px solid var(--border, #e5e7eb)",
          background: "#ffffff",
        }}
      />

      {/* Legend */}
      <div className="flex items-center gap-5 py-2 text-xs text-muted-foreground shrink-0">
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3.5 h-3.5 rounded border-2" style={{ backgroundColor: "#fee2e2", borderColor: "#dc2626" }} />
          Critical
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-3.5 h-3.5 rounded border-2" style={{ backgroundColor: "#f0f4ff", borderColor: "#94a3b8" }} />
          Non-critical
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-6 border-t-2" style={{ borderColor: "#dc2626" }} />
          Critical edge
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block w-6 border-t-2 border-dashed" style={{ borderColor: "#64748b" }} />
          Non-critical edge
        </div>
      </div>
    </div>
  );
}
