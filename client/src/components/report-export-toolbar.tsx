import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Database, Printer } from 'lucide-react';
import { exportService, ReportData, ExportOptions } from '@/lib/export-service';
import { useToast } from '@/hooks/use-toast';

interface ReportExportToolbarProps {
  reportData: ReportData;
  isLoading?: boolean;
}

export function ReportExportToolbar({ reportData, isLoading = false }: ReportExportToolbarProps) {
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();

  const handleQuickExport = async (format: 'csv' | 'pdf', reportType: 'executive' | 'detailed' | 'financial' | 'timeline') => {
    setExporting(true);
    try {
      // Preload charts for faster export if it's a PDF with executive quality
      if (format === 'pdf' && reportType === 'executive') {
        toast({
          title: "Preparing Export",
          description: "Optimizing charts for executive quality...",
        });
        
        // Preload key charts with executive quality settings
        const chartIds = ['cash-flow-forecast', 'performance-trends', 'gantt-chart'];
        await exportService.preloadChartsForExport(chartIds, { 
          executiveQuality: true, 
          useCache: true 
        });
      }
      
      const exportOptions: ExportOptions = { 
        format, 
        reportType,
        includeCharts: format === 'pdf' ? true : false 
      };
      await exportService.exportReport(reportData, exportOptions);
      
      toast({
        title: "Export Successful",
        description: `${reportType} report exported as ${format.toUpperCase()}`,
      });
    } catch (error) {
      console.error('Export error:', error);
      toast({
        title: "Export Failed",
        description: "Unable to generate report. Please try again.",
        variant: "destructive"
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="mb-6">
      {/* Simplified Export Buttons */}
      <div className="flex gap-4">
        <Button
          variant="ghost"
          onClick={() => handleQuickExport('pdf', 'executive')}
          disabled={isLoading || exporting}
          className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border flex items-center gap-2"
        >
          <Printer className="h-4 w-4" />
          Export PDF
        </Button>
        <Button
          variant="ghost"
          onClick={() => handleQuickExport('csv', 'detailed')}
          disabled={isLoading || exporting}
          className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border flex items-center gap-2"
        >
          <Database className="h-4 w-4" />
          Export Excel
        </Button>
      </div>
    </div>
  );
}