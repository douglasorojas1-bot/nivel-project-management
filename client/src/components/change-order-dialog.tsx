import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/earned-value";
import { Badge } from "@/components/ui/badge";
import { ChangeOrder, Task } from "@shared/schema";
import { AlertTriangle, CheckCircle2, Clock, FileText, TrendingUp, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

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
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto bg-white">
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

          {/* Glossary Section */}
          <div className="border-t border-border pt-4">
            <div className="w-full">
              <Accordion type="single" collapsible>
                <AccordionItem value="glossary">
                  <AccordionTrigger className="text-sm font-semibold text-foreground hover:no-underline">
                    <div className="flex items-center gap-2">
                      <HelpCircle className="h-4 w-4 text-muted-foreground" />
                      <span>Understanding the Terms</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-4 text-sm text-muted-foreground pt-2">
                      <div>
                        <p className="font-semibold text-foreground mb-1">BAC (Budget at Completion)</p>
                        <p>The total amount of money originally approved for this project. This is your baseline budget before any changes.</p>
                      </div>
                      <div>
                        <p className="font-semibold text-foreground mb-1">EAC (Estimate at Completion)</p>
                        <p>Our best guess at what the project will actually cost when it's finished, based on how much we've spent so far and how efficiently we're working. This number updates as the project progresses.</p>
                      </div>
                      <div>
                        <p className="font-semibold text-foreground mb-1">Change Orders</p>
                        <p>Requests to add, remove, or modify work that wasn't in the original plan. These can increase or decrease the project cost and timeline.</p>
                      </div>
                      <div>
                        <p className="font-semibold text-foreground mb-1">Pending Change Orders</p>
                        <p>Change orders that have been submitted but haven't been approved or rejected yet. These are waiting for a decision and could affect your budget if approved.</p>
                      </div>
                      <div>
                        <p className="font-semibold text-foreground mb-1">Approved Change Orders</p>
                        <p>Change orders that have been officially approved. These are already included in your current approved budget.</p>
                      </div>
                      <div>
                        <p className="font-semibold text-foreground mb-1">Credits</p>
                        <p>Change orders that reduce the project cost, like removing work or finding cheaper alternatives. These show as negative amounts.</p>
                      </div>
                      <div>
                        <p className="font-semibold text-foreground mb-1">Scope</p>
                        <p>The total amount of work included in the project. When scope changes (additions or removals), it usually affects both cost and schedule.</p>
                      </div>
                      <div>
                        <p className="font-semibold text-foreground mb-1">Baseline</p>
                        <p>The original approved plan for the project, including budget, schedule, and scope. This is what you compare everything else against.</p>
                      </div>
                      <div>
                        <p className="font-semibold text-foreground mb-1">BAC′ (BAC Prime)</p>
                        <p>What your budget would become if all pending change orders are approved. This shows the potential impact of decisions still being made.</p>
                      </div>
                      <div>
                        <p className="font-semibold text-foreground mb-1">EAC′ (EAC Prime)</p>
                        <p>What your final cost estimate would become if all pending change orders are approved. This helps you see the full financial picture including pending decisions.</p>
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function formatDate(date: string | Date | null | undefined) {
  if (!date) return "N/A";
  return new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
