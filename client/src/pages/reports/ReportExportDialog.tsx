import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Printer } from 'lucide-react';
import type { ExportChartSelection } from '../reports-types';
import type { SetStateAction } from 'react';

interface ReportExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isExporting: boolean;
  selectedCharts: ExportChartSelection;
  setSelectedCharts: (value: SetStateAction<ExportChartSelection>) => void;
  onConfirm: () => void;
}

export default function ReportExportDialog({
  open,
  onOpenChange,
  isExporting,
  selectedCharts: _selectedCharts,
  setSelectedCharts: _setSelectedCharts,
  onConfirm,
}: ReportExportDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="h-5 w-5 text-blue-600" /> Export Report
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-sm font-medium">Included in this PDF export:</Label>
            <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
              <li>Executive overview with SPI, CPI, and progress callouts</li>
              <li>Financial snapshot covering budget, spend, and variances</li>
              <li>Priority action list for schedule, cost, momentum, and risk</li>
              <li>Upcoming milestones with status and dates</li>
              <li>Risk outlook summary with current level and watchpoints</li>
              <li>Critical task watchlist with owners, dates, and cost variance</li>
            </ul>
          </div>
          <p className="text-xs text-muted-foreground">
            Charts and visuals can still be exported—open any chart on the report page and use its download controls for PNG/PDF snapshots. Use CSV/Excel when you need the raw underlying data.
          </p>
        </div>
        <DialogFooter className="pt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onConfirm} disabled={isExporting}>
            {isExporting ? 'Exporting…' : 'Export PDF'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
