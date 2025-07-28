import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Download, FileText, Database, Printer, Clock } from 'lucide-react';
import { exportService, ReportData, ExportOptions } from '@/lib/export-service';
import { useToast } from '@/hooks/use-toast';

interface ReportExportToolbarProps {
  reportData: ReportData;
  isLoading?: boolean;
}

export function ReportExportToolbar({ reportData, isLoading = false }: ReportExportToolbarProps) {
  const [selectedFormat, setSelectedFormat] = useState<'csv' | 'pdf' | 'json'>('pdf');
  const [selectedReportType, setSelectedReportType] = useState<'executive' | 'detailed' | 'financial' | 'timeline'>('executive');
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();

  const handleExport = async () => {
    if (!reportData.project || !reportData.tasks) {
      toast({
        title: "Export Failed",
        description: "Report data is not available. Please ensure project data is loaded.",
        variant: "destructive"
      });
      return;
    }

    setExporting(true);
    try {
      const exportOptions: ExportOptions = {
        format: selectedFormat,
        reportType: selectedReportType,
        includeCharts: true
      };

      await exportService.exportReport(reportData, exportOptions);
      
      toast({
        title: "Export Successful",
        description: `${selectedReportType} report exported as ${selectedFormat.toUpperCase()}`,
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

  const handleQuickExport = async (format: 'csv' | 'pdf', reportType: 'executive' | 'detailed' | 'financial' | 'timeline') => {
    setExporting(true);
    try {
      const exportOptions: ExportOptions = { format, reportType };
      await exportService.exportReport(reportData, exportOptions);
      
      toast({
        title: "Quick Export Successful",
        description: `${reportType} report exported as ${format.toUpperCase()}`,
      });
    } catch (error) {
      console.error('Quick export error:', error);
      toast({
        title: "Export Failed",
        description: "Unable to generate report. Please try again.",
        variant: "destructive"
      });
    } finally {
      setExporting(false);
    }
  };

  const getFormatIcon = (format: string) => {
    switch (format) {
      case 'pdf': return <Printer className="h-4 w-4" />;
      case 'csv': return <Database className="h-4 w-4" />;
      case 'json': return <FileText className="h-4 w-4" />;
      default: return <Download className="h-4 w-4" />;
    }
  };

  const getReportTypeDescription = (type: string) => {
    switch (type) {
      case 'executive': return 'High-level summary for stakeholders';
      case 'detailed': return 'Comprehensive task and cost breakdown';
      case 'financial': return 'Budget and cost analysis focus';
      case 'timeline': return 'Schedule and milestone tracking';
      default: return '';
    }
  };

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Download className="h-5 w-5" />
          Export Reports
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Quick Export Buttons */}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleQuickExport('pdf', 'executive')}
            disabled={isLoading || exporting}
            className="flex items-center gap-2"
          >
            <Printer className="h-4 w-4" />
            Executive PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleQuickExport('csv', 'detailed')}
            disabled={isLoading || exporting}
            className="flex items-center gap-2"
          >
            <Database className="h-4 w-4" />
            Detailed CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleQuickExport('pdf', 'financial')}
            disabled={isLoading || exporting}
            className="flex items-center gap-2"
          >
            <FileText className="h-4 w-4" />
            Financial PDF
          </Button>
        </div>

        {/* Custom Export Options */}
        <div className="border-t pt-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Format</label>
              <Select value={selectedFormat} onValueChange={(value: any) => setSelectedFormat(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pdf">
                    <div className="flex items-center gap-2">
                      <Printer className="h-4 w-4" />
                      PDF Report
                    </div>
                  </SelectItem>
                  <SelectItem value="csv">
                    <div className="flex items-center gap-2">
                      <Database className="h-4 w-4" />
                      CSV Data
                    </div>
                  </SelectItem>
                  <SelectItem value="json">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      JSON Data
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Report Type</label>
              <Select value={selectedReportType} onValueChange={(value: any) => setSelectedReportType(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="executive">Executive Summary</SelectItem>
                  <SelectItem value="detailed">Detailed Analysis</SelectItem>
                  <SelectItem value="financial">Financial Report</SelectItem>
                  <SelectItem value="timeline">Timeline Report</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Action</label>
              <Button
                onClick={handleExport}
                disabled={isLoading || exporting}
                className="w-full flex items-center gap-2"
              >
                {exporting ? (
                  <>
                    <Clock className="h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    {getFormatIcon(selectedFormat)}
                    Export Report
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Report Type Description */}
          <div className="text-sm text-muted-foreground bg-muted p-3 rounded">
            <strong>{selectedReportType.charAt(0).toUpperCase() + selectedReportType.slice(1)} Report:</strong>{' '}
            {getReportTypeDescription(selectedReportType)}
          </div>
        </div>

        {/* Report Status */}
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <Badge variant="outline">
            {reportData.tasks?.length || 0} tasks
          </Badge>
          <Badge variant="outline">
            Generated: {new Date().toLocaleDateString()}
          </Badge>
          {reportData.project && (
            <Badge variant="outline">
              Budget: ${parseFloat(reportData.project.totalBudget || '0').toLocaleString()}
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}