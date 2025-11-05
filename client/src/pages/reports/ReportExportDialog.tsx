import { Checkbox } from '@/components/ui/checkbox';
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
  selectedCharts,
  setSelectedCharts,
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
          <div className="space-y-3">
            <Label className="text-sm font-medium">Select Charts to Include:</Label>
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <Checkbox id="kpi-metrics" checked={selectedCharts.kpiMetrics} disabled aria-readonly />
                <Label htmlFor="kpi-metrics" className="text-sm text-muted-foreground">
                  KPI Metrics (always included)
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="cash-flow"
                  checked={selectedCharts.cashFlowForecast}
                  onCheckedChange={(checked) =>
                    setSelectedCharts((current) => ({ ...current, cashFlowForecast: checked === true }))
                  }
                />
                <Label htmlFor="cash-flow" className="text-sm">
                  Cash Flow Forecast
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="performance-intelligence"
                  checked={selectedCharts.performanceIntelligence}
                  onCheckedChange={(checked) =>
                    setSelectedCharts((current) => ({ ...current, performanceIntelligence: checked === true }))
                  }
                />
                <Label htmlFor="performance-intelligence" className="text-sm">
                  Performance Intelligence (Trends + Forecasting)
                </Label>
              </div>
            </div>
          </div>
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
