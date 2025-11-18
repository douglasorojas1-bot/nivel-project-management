import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/earned-value";
import { Badge } from "@/components/ui/badge";
import { ChangeOrder, Task } from "@shared/schema";
import { AlertTriangle, CheckCircle2, Clock, FileText, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChangeOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  changeOrders: ChangeOrder[];
  budgetAtCompletion: number;
  estimateAtCompletion: number;
  tasks?: Task[];
}

export function ChangeOrderDialog({ 
  open, 
  onOpenChange, 
  changeOrders,
  budgetAtCompletion,
  estimateAtCompletion,
  tasks = []
}: ChangeOrderDialogProps) {
  const parseCurrencyValue = (value: unknown): number => {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const parsed = parseFloat(value);
      return isNaN(parsed) ? 0 : parsed;
    }
    return 0;
  };

  const pendingCOs = changeOrders.filter(co => co.status === 'pending');
  const approvedCOs = changeOrders.filter(co => co.status === 'approved');
  const rejectedCOs = changeOrders.filter(co => co.status === 'rejected');

  const pendingTotal = pendingCOs.reduce((sum, co) => sum + (co.type === 'credit' ? -parseCurrencyValue(co.amount) : parseCurrencyValue(co.amount)), 0);
  const approvedTotal = approvedCOs.reduce((sum, co) => sum + (co.type === 'credit' ? -parseCurrencyValue(co.amount) : parseCurrencyValue(co.amount)), 0);
  
  const impactColor = pendingTotal > 0 ? 'text-rose-600' : pendingTotal < 0 ? 'text-emerald-600' : 'text-muted-foreground';

  const getTaskName = (taskId?: number | null) => {
    if (!taskId) return null;
    const task = tasks.find(t => t.id === taskId);
    return task ? task.name : null;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            Change Order Impact Analysis
          </DialogTitle>
          <DialogDescription>
            Detailed breakdown of scope changes and their impact on project budget and forecast.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 py-4">
          {/* Impact Summary Cards */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-card p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Pending Impact</p>
              <p className={cn("text-2xl font-bold mt-2", impactColor)}>
                {pendingTotal > 0 ? '+' : ''}{formatCurrency(pendingTotal)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {pendingCOs.length} pending items
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-card p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Approved to Date</p>
              <p className="text-2xl font-bold mt-2 text-foreground">
                {approvedTotal > 0 ? '+' : ''}{formatCurrency(approvedTotal)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {approvedCOs.length} approved items
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-card p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Projected Finish</p>
              <p className="text-2xl font-bold mt-2 text-foreground">
                {formatCurrency(estimateAtCompletion + pendingTotal)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                EAC + Pending COs
              </p>
            </div>
          </div>

          {/* Pending Change Orders List */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-500" />
              Pending Decisions
            </h3>
            {pendingCOs.length === 0 ? (
              <div className="p-4 border border-dashed rounded-lg text-center text-sm text-muted-foreground">
                No pending change orders.
              </div>
            ) : (
              <div className="grid gap-3">
                {pendingCOs.map(co => {
                  const taskName = getTaskName(co.taskId);
                  return (
                    <div key={co.id} className="flex items-center justify-between p-3 rounded-lg border border-border bg-card/50 hover:bg-card transition-colors">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm">{co.title}</span>
                          <Badge variant="outline" className="text-[10px]">{co.type}</Badge>
                          {co.reference && <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">Ref: {co.reference}</span>}
                        </div>
                        {taskName && (
                          <div className="text-xs text-primary/80 font-medium flex items-center gap-1">
                            <span className="uppercase tracking-wide text-[10px] text-muted-foreground">Source:</span>
                            {taskName}
                          </div>
                        )}
                        <p className="text-xs text-muted-foreground line-clamp-1">{co.description || "No description"}</p>
                      </div>
                      <div className="text-right shrink-0 ml-4">
                        <p className={cn("font-semibold text-sm", co.type === 'credit' ? "text-emerald-600" : "text-foreground")}>
                          {co.type === 'credit' ? '-' : '+'}{formatCurrency(parseCurrencyValue(co.amount))}
                        </p>
                        <p className="text-[10px] text-muted-foreground">{formatDate(co.submittedDate)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Approved History */}
          {approvedCOs.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Approved History
              </h3>
              <div className="grid gap-3">
                {approvedCOs.map(co => {
                  const taskName = getTaskName(co.taskId);
                  return (
                    <div key={co.id} className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/20">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm text-muted-foreground">{co.title}</span>
                          <Badge variant="secondary" className="text-[10px] bg-emerald-100 text-emerald-700 border-emerald-200">Approved</Badge>
                          {co.reference && <span className="text-xs text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded">Ref: {co.reference}</span>}
                        </div>
                        {taskName && (
                          <div className="text-xs text-muted-foreground font-medium flex items-center gap-1">
                            <span className="uppercase tracking-wide text-[10px] opacity-70">Source:</span>
                            {taskName}
                          </div>
                        )}
                      </div>
                      <p className={cn("font-medium text-sm shrink-0 ml-4", co.type === 'credit' ? "text-emerald-600" : "text-muted-foreground")}>
                        {co.type === 'credit' ? '-' : '+'}{formatCurrency(parseCurrencyValue(co.amount))}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function formatDate(date: string | Date | null | undefined) {
  if (!date) return "N/A";
  return new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
