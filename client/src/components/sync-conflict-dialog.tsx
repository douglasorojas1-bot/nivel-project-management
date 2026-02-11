import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Clock, User } from 'lucide-react';
import { Task } from '@shared/schema';

interface ConflictData {
  taskId: number;
  taskName: string;
  localValue: any;
  serverValue: any;
  conflictType: 'progress' | 'cost' | 'status' | 'dates';
  lastModified: {
    local: Date;
    server: Date;
  };
}

interface SyncConflictDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conflicts: ConflictData[];
  onResolve: (resolution: 'keep-local' | 'keep-server' | 'merge') => void;
}

export function SyncConflictDialog({ 
  open, 
  onOpenChange, 
  conflicts, 
  onResolve 
}: SyncConflictDialogProps) {
  const [selectedResolution, setSelectedResolution] = useState<'keep-local' | 'keep-server' | 'merge'>('keep-server');

  const formatValue = (value: any, type: string) => {
    if (value && typeof value === 'object') {
      if (type === 'cost') {
        const estimated = value.estimatedCost ?? 'n/a';
        const actual = value.actualCost ?? 'n/a';
        return `Est: $${Number(estimated || 0).toLocaleString()} | Act: $${Number(actual || 0).toLocaleString()}`;
      }
      if (type === 'dates') {
        const start = value.startDate ? new Date(value.startDate).toLocaleDateString() : 'n/a';
        const end = value.endDate ? new Date(value.endDate).toLocaleDateString() : 'n/a';
        return `${start} -> ${end}`;
      }
    }

    switch (type) {
      case 'progress':
        return `${value}%`;
      case 'cost':
        return `$${Number(value).toLocaleString()}`;
      case 'status':
        return value;
      case 'dates':
        return new Date(value).toLocaleDateString();
      default:
        return String(value);
    }
  };

  const getConflictIcon = (type: string) => {
    switch (type) {
      case 'progress':
        return <Clock className="h-4 w-4" />;
      case 'cost':
        return <span className="text-xs">$</span>;
      default:
        return <AlertTriangle className="h-4 w-4" />;
    }
  };

  if (conflicts.length === 0) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-orange-500" />
            Sync Conflicts Detected
          </DialogTitle>
          <DialogDescription>
            Changes were made both locally and on the server. Choose how to resolve conflicts.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 max-h-60 overflow-y-auto">
          {conflicts.map((conflict, index) => (
            <div key={index} className="border rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {getConflictIcon(conflict.conflictType)}
                  <span className="font-medium">{conflict.taskName}</span>
                  <Badge variant="outline" className="text-xs">
                    {conflict.conflictType}
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="space-y-1">
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <User className="h-3 w-3" />
                    <span>Your Changes</span>
                  </div>
                  <div className="font-medium">
                    {formatValue(conflict.localValue, conflict.conflictType)}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Modified: {conflict.lastModified.local.toLocaleString()}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-1 text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    <span>Server Changes</span>
                  </div>
                  <div className="font-medium">
                    {formatValue(conflict.serverValue, conflict.conflictType)}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Modified: {conflict.lastModified.server.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          <div className="text-sm font-medium">Resolution Strategy:</div>
          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="resolution"
                value="keep-server"
                checked={selectedResolution === 'keep-server'}
                onChange={(e) => setSelectedResolution(e.target.value as any)}
                className="w-4 h-4"
              />
              <span>Keep server version (recommended)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="resolution"
                value="keep-local"
                checked={selectedResolution === 'keep-local'}
                onChange={(e) => setSelectedResolution(e.target.value as any)}
                className="w-4 h-4"
              />
              <span>Keep my local changes</span>
            </label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => onResolve(selectedResolution)}>
            Resolve Conflicts
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}