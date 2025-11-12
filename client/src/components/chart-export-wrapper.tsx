import { useState, type CSSProperties, type ReactNode } from 'react';
import { Loader2, FileDown } from 'lucide-react';

import { useToast } from '@/hooks/use-toast';
import { exportService } from '@/lib/export-service';
import { cn } from '@/lib/utils';
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
} from '@/components/ui/context-menu';

interface ChartExportWrapperProps {
  chartId: string;
  title: string;
  subtitle?: string;
  filename?: string;
  orientation?: 'portrait' | 'landscape';
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
  appendHtml?: string;
}

const DEFAULT_BACKGROUND = '#ffffff';

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

export function ChartExportWrapper({
  chartId,
  title,
  subtitle,
  filename,
  orientation = 'landscape',
  className,
  style,
  children,
  appendHtml,
}: ChartExportWrapperProps) {
  const { toast } = useToast();
  const [isExporting, setIsExporting] = useState(false);

  const resolvedFilename = filename || `${slugify(title) || 'chart'}-${new Date().toISOString().slice(0, 10)}.pdf`;

  const handleExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const success = await exportService.exportChartSvgAsPdf(chartId, {
        filename: resolvedFilename,
        title,
        subtitle,
        orientation,
        backgroundColor: DEFAULT_BACKGROUND,
        appendHtml,
      });

      if (!success) {
        throw new Error('Unable to generate PDF from chart data. Please try again.');
      }

      toast({
        title: 'Export ready',
        description: `${title} downloaded as PDF.`,
      });
    } catch (error) {
      console.error(`Chart PDF export failed for ${chartId}:`, error);
      toast({
        title: 'Export failed',
        description:
          error instanceof Error
            ? error.message
            : 'Something went wrong while exporting the chart. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          id={chartId}
          className={cn('relative group/chart-export', className)}
          style={style}
          aria-busy={isExporting}
          data-chart-export="true"
        >
          {children}
          {isExporting && (
            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 rounded-md bg-white/85 text-sm font-medium text-blue-700 backdrop-blur-sm">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Preparing PDF…</span>
            </div>
          )}
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-52">
        <ContextMenuItem
          inset
          disabled={isExporting}
          onSelect={(event) => {
            event.preventDefault();
            void handleExport();
          }}
        >
          <FileDown className="mr-2 h-4 w-4 text-blue-600" />
          {isExporting ? 'Exporting…' : 'Export chart as PDF'}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

