// Enhanced Reporting and Export Service
// Lightweight implementation for generating various report formats

import { Task, Project } from '@shared/schema';


export interface ReportData {
  project: Project;
  tasks: Task[];
  earnedValueMetrics: any;
  reportDate: string;
  reportType: 'executive' | 'detailed' | 'comprehensive' | 'financial' | 'timeline';
  chartsToInclude?: string[];
  showPerformanceDashboard?: boolean;
  chartImages?: {
    cashFlowForecast?: string;
    performanceTrends?: string;
    performanceForecasting?: string;
    ganttChart?: string;
  };
  additionalCharts?: Array<{ title: string; image: string }>;
}

export interface ExportOptions {
  format: 'csv' | 'pdf' | 'json';
  reportType: 'executive' | 'detailed' | 'comprehensive' | 'financial' | 'timeline';
  includeCharts?: boolean;
  dateRange?: { start: string; end: string };
}

interface ImagePdfOptions {
  filename: string;
  orientation: 'portrait' | 'landscape';
  title: string;
  subtitle?: string;
}

const SERVER_PDF_POLL_INTERVAL_MS = 800;
const SERVER_PDF_TIMEOUT_MS = 20_000;

class ExportService {

  private sanitizeText(input: unknown): string {
    const value = typeof input === 'string' ? input : String(input ?? '');
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private downloadBlob(blob: Blob, filename: string) {
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(anchor);
  }

  private async pollServerPdfJob(jobId: string): Promise<boolean> {
    const start = Date.now();
    while (Date.now() - start < SERVER_PDF_TIMEOUT_MS) {
      await new Promise((resolve) => setTimeout(resolve, SERVER_PDF_POLL_INTERVAL_MS));
      const statusResponse = await fetch(`/api/exports/pdf/jobs/${jobId}`);
      if (!statusResponse.ok) return false;
      const status = await statusResponse.json();
      if (status.status === 'done') return true;
      if (status.status === 'error') throw new Error(status.error || 'Server PDF failed');
    }
    return false;
  }
  
  // Enhanced SVG optimization for better PDF rendering
  private optimizeSVGForPDF(svgElement: SVGElement): void {
    // Ensure proper viewBox for scaling
    if (!svgElement.getAttribute('viewBox')) {
      const rect = svgElement.getBoundingClientRect();
      svgElement.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`);
    }
    
    // Set fixed dimensions for consistent rendering
    const width = svgElement.getAttribute('width') || '800';
    const height = svgElement.getAttribute('height') || '600';
    svgElement.setAttribute('width', width);
    svgElement.setAttribute('height', height);
    
    // Optimize text rendering for PDF
    const textElements = svgElement.querySelectorAll('text, tspan');
    textElements.forEach(textEl => {
      // Ensure font fallbacks
      const currentFont = textEl.getAttribute('font-family') || 'inherit';
      if (!currentFont.includes('Arial') && !currentFont.includes('sans-serif')) {
        textEl.setAttribute('font-family', `${currentFont}, Arial, sans-serif`);
      }
      
      // Improve text rendering
      textEl.setAttribute('text-rendering', 'optimizeLegibility');
      textEl.setAttribute('shape-rendering', 'crispEdges');
    });
    
    // Optimize paths and shapes for crisp rendering
    const pathElements = svgElement.querySelectorAll('path, rect, circle, line, polygon');
    pathElements.forEach(pathEl => {
      pathEl.setAttribute('shape-rendering', 'crispEdges');
      pathEl.setAttribute('vector-effect', 'non-scaling-stroke');
    });
    
    // Remove unnecessary elements that don't export well
    const animateElements = svgElement.querySelectorAll('animate, animateTransform, set');
    animateElements.forEach(el => el.remove());
    
    // Ensure proper stroke and fill attributes
    const styledElements = svgElement.querySelectorAll('[stroke], [fill]');
    styledElements.forEach(el => {
      const stroke = el.getAttribute('stroke');
      const fill = el.getAttribute('fill');
      
      // Convert transparent fills to white for better PDF contrast
      if (fill === 'transparent' || fill === 'rgba(0,0,0,0)') {
        el.setAttribute('fill', '#ffffff');
      }
      
      // Ensure stroke widths are appropriate for print
      const strokeWidth = el.getAttribute('stroke-width');
      if (strokeWidth && parseFloat(strokeWidth) < 0.5) {
        el.setAttribute('stroke-width', '0.5');
      }
    });
  }
  
  // Executive layout templates for professional reporting
  private createExecutiveLayout(reportData: ReportData): string {
    const { project, earnedValueMetrics, reportDate, reportType } = reportData;
    
    return `
      <div class="executive-report" style="font-family: 'Arial', sans-serif; color: #1a1a1a; background: #ffffff;">
        <!-- Executive Header -->
        <div class="report-header" style="border-bottom: 2px solid #374151; padding: 24px 0; margin-bottom: 32px;">
          <h1 style="font-size: 28px; font-weight: 600; margin: 0; color: #1f2937;">${project.name}</h1>
          <p style="font-size: 16px; color: #6b7280; margin: 8px 0 0 0;">${reportType.charAt(0).toUpperCase() + reportType.slice(1)} Report - ${reportDate}</p>
        </div>
        
        <!-- Executive Summary Cards -->
        <div class="executive-summary" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 20px; margin-bottom: 32px;">
          <div class="summary-card" style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px;">
            <h3 style="font-size: 14px; font-weight: 600; color: #6b7280; margin: 0 0 8px 0; text-transform: uppercase; letter-spacing: 0.05em;">Schedule Performance</h3>
            <p style="font-size: 32px; font-weight: 700; margin: 0; color: ${earnedValueMetrics?.spi >= 1 ? '#065f46' : earnedValueMetrics?.spi >= 0.8 ? '#d97706' : '#dc2626'};">
              ${earnedValueMetrics?.spi ? (earnedValueMetrics.spi * 100).toFixed(0) + '%' : 'N/A'}
            </p>
            <p style="font-size: 12px; color: #6b7280; margin: 4px 0 0 0;">SPI: ${earnedValueMetrics?.spi?.toFixed(2) || 'N/A'}</p>
          </div>
          
          <div class="summary-card" style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px;">
            <h3 style="font-size: 14px; font-weight: 600; color: #6b7280; margin: 0 0 8px 0; text-transform: uppercase; letter-spacing: 0.05em;">Cost Performance</h3>
            <p style="font-size: 32px; font-weight: 700; margin: 0; color: ${earnedValueMetrics?.cpi >= 1 ? '#065f46' : earnedValueMetrics?.cpi >= 0.8 ? '#d97706' : '#dc2626'};">
              ${earnedValueMetrics?.cpi ? (earnedValueMetrics.cpi * 100).toFixed(0) + '%' : 'N/A'}
            </p>
            <p style="font-size: 12px; color: #6b7280; margin: 4px 0 0 0;">CPI: ${earnedValueMetrics?.cpi?.toFixed(2) || 'N/A'}</p>
          </div>
          
          <div class="summary-card" style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px;">
            <h3 style="font-size: 14px; font-weight: 600; color: #6b7280; margin: 0 0 8px 0; text-transform: uppercase; letter-spacing: 0.05em;">Budget Status</h3>
            <p style="font-size: 32px; font-weight: 700; margin: 0; color: ${earnedValueMetrics?.cv >= 0 ? '#065f46' : '#dc2626'};">
              ${earnedValueMetrics?.cv ? (earnedValueMetrics.cv >= 0 ? '+' : '') + '$' + Math.abs(earnedValueMetrics.cv).toLocaleString() : 'N/A'}
            </p>
            <p style="font-size: 12px; color: #6b7280; margin: 4px 0 0 0;">Cost Variance</p>
          </div>
        </div>
      </div>
    `;
  }
  
  // Enhanced error handling with detailed logging and recovery strategies
  private async handleCaptureError(elementId: string, error: any, fallbackOptions?: any): Promise<string | null> {
    console.error(`❌ Primary capture failed for "${elementId}":`, {
      error: error.message || error,
      elementExists: !!document.getElementById(elementId),
      timestamp: new Date().toISOString()
    });
    
    // Strategy 1: Retry with simplified options
    try {
      console.log(`🔄 Attempting simplified capture for ${elementId}...`);
      const element = document.getElementById(elementId);
      if (!element) {
        console.error(`❌ Element "${elementId}" not found during fallback`);
        return this.createFallbackImage(elementId, 'Element not found');
      }
      
      const mod = await import('dom-to-image');
      const domtoimage = (mod as any).default || mod;
      const simplifiedOptions = {
        bgcolor: '#ffffff',
        quality: 0.8,
        scale: 1,
        ...fallbackOptions
      };
      
      const imageData = await domtoimage.toPng(element, simplifiedOptions);
      console.log(`✅ Simplified capture successful for ${elementId}`);
      return imageData;
      
    } catch (fallbackError) {
      console.error(`❌ Simplified capture also failed for "${elementId}":`, fallbackError);
      
      // Strategy 2: Try alternative capture method
      try {
        console.log(`🔄 Attempting alternative capture method for ${elementId}...`);
        const element = document.getElementById(elementId);
        if (element) {
          const mod = await import('dom-to-image');
          const domtoimage = (mod as any).default || mod;
          const imageData = await domtoimage.toJpeg(element, { quality: 0.9, bgcolor: '#ffffff' });
          console.log(`✅ Alternative capture (JPEG) successful for ${elementId}`);
          return imageData;
        }
      } catch (alternativeError) {
        console.error(`❌ Alternative capture failed for "${elementId}":`, alternativeError);
      }
      
      // Strategy 3: html2canvas fallback for stubborn nodes
      try {
        console.log(`🔄 Attempting html2canvas fallback for ${elementId}...`);
        const element = document.getElementById(elementId);
        if (element) {
          const { default: html2canvas } = await import('html2canvas');
          const canvas = await html2canvas(element as HTMLElement, {
            backgroundColor: '#ffffff',
            scale: (fallbackOptions?.scale || 2),
            useCORS: true,
            windowWidth: element.scrollWidth,
            windowHeight: element.scrollHeight,
          });
          const png = canvas.toDataURL('image/png', 0.95);
          console.log(`✅ html2canvas capture successful for ${elementId}`);
          return png;
        }
      } catch (h2cError) {
        console.error(`❌ html2canvas fallback failed for "${elementId}":`, h2cError);
      }
      
      // Strategy 3: Create informative placeholder
      return this.createFallbackImage(elementId, 'Capture failed - multiple attempts');
    }
  }
  
  // Create professional fallback images for failed captures
  private createFallbackImage(elementId: string, reason: string): string {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    
    if (ctx) {
      // Professional gradient background
      const gradient = ctx.createLinearGradient(0, 0, 0, 400);
      gradient.addColorStop(0, '#f8fafc');
      gradient.addColorStop(1, '#e2e8f0');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 800, 400);
      
      // Border
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, 798, 398);
      
      // Title
      ctx.fillStyle = '#374151';
      ctx.font = 'bold 24px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Chart Not Available', 400, 180);
      
      // Subtitle
      ctx.fillStyle = '#6b7280';
      ctx.font = '16px Arial, sans-serif';
      ctx.fillText(`${elementId.replace(/-/g, ' ').replace(/([A-Z])/g, ' $1').trim()}`, 400, 210);
      
      // Reason
      ctx.fillStyle = '#9ca3af';
      ctx.font = '14px Arial, sans-serif';
      ctx.fillText(`(${reason})`, 400, 240);
      
      return canvas.toDataURL('image/png');
    }
    
    return '';
  }
  
  // Advanced dom-to-image capture - optimized for executive quality exports
  async captureChartAsImage(elementId: string, options?: {
    backgroundColor?: string;
    scale?: number;
    executiveQuality?: boolean;
  }): Promise<string | null> {
    try {
      console.log(`🔍 Looking for element with ID: ${elementId}`);
      const element = document.getElementById(elementId);
      if (!element) {
        console.warn(`❌ Element with ID "${elementId}" not found`);
        return null;
      }

      // Wait briefly for layout to stabilize
      for (let i = 0; i < 10; i++) {
        if (element.offsetWidth > 0 && element.offsetHeight > 0) break;
        await new Promise(r => setTimeout(r, 100));
      }
      // Double RAF to allow Recharts to finish first paint
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      console.log(`✅ Found element: ${elementId}, dimensions: ${element.offsetWidth}x${element.offsetHeight}`);
      console.log(`🔍 Element visibility: ${window.getComputedStyle(element).display}, opacity: ${window.getComputedStyle(element).opacity}`);
      
      // Configure executive quality setting early for use throughout the function
      const isExecutiveQuality = options?.executiveQuality || false;
      
      // Check for SVG content (Recharts) and apply optimizations
      let svgElements = element.querySelectorAll('svg');
      // If no svg yet, wait a bit and recheck (up to ~1s)
      if (svgElements.length === 0) {
        for (let i = 0; i < 5; i++) {
          await new Promise(r => setTimeout(r, 200));
          svgElements = element.querySelectorAll('svg');
          if (svgElements.length > 0) break;
        }
      }
      console.log(`🔍 Found ${svgElements.length} SVG elements in container`);
      if (svgElements.length > 0) {
        const firstSvg = svgElements[0];
        console.log(`🔍 First SVG dimensions: ${firstSvg.getAttribute('width')}x${firstSvg.getAttribute('height')}`);
        console.log(`🔍 SVG viewBox: ${firstSvg.getAttribute('viewBox')}`);
        
        // Apply enhanced SVG optimizations and disable animations
        svgElements.forEach(svg => {
          // Disable animations for export
          svg.style.animation = 'none';
          svg.style.transition = 'none';
          const animatedElements = svg.querySelectorAll('*[style*="animation"], *[style*="transition"]');
          animatedElements.forEach(el => {
            (el as HTMLElement).style.animation = 'none';
            (el as HTMLElement).style.transition = 'none';
          });
          
          // Apply SVG optimizations for better PDF rendering
          if (isExecutiveQuality) {
            this.optimizeSVGForPDF(svg as SVGElement);
            console.log(`✨ Applied executive SVG optimizations to ${svg.tagName}`);
          }
        });
      }

      // Wait for charts to render and animations to stop
      await new Promise(resolve => setTimeout(resolve, options?.executiveQuality ? 2000 : 1000));

      // Import dom-to-image dynamically
      let domtoimage: any;
      try {
        const mod = await import('dom-to-image');
        domtoimage = (mod as any).default || mod;
        console.log('✅ dom-to-image imported successfully');
      } catch (importError) {
        console.error('❌ Failed to import dom-to-image:', importError);
        return null;
      }
      
      console.log(`📸 Capturing with dom-to-image...`);
      
      // Configure enhanced capture options for executive quality
      const captureOptions = {
        bgcolor: options?.backgroundColor || '#ffffff',
        quality: isExecutiveQuality ? 1.0 : 0.95,
        scale: options?.scale || (isExecutiveQuality ? 3 : 2),
        pixelRatio: window.devicePixelRatio || 1,
        width: element.offsetWidth * (isExecutiveQuality ? 3 : 2),
        height: element.offsetHeight * (isExecutiveQuality ? 3 : 2),
        style: {
          transform: 'scale(1)',
          transformOrigin: 'top left',
          fontFamily: 'Arial, sans-serif',
          fontSize: isExecutiveQuality ? '14px' : '12px'
        },
        filter: (node: HTMLElement) => {
          // Filter out unwanted elements for cleaner export
          if (node.tagName === 'SCRIPT') return false;
          if (node.tagName === 'NOSCRIPT') return false;
          if (node.classList?.contains('no-export')) return false;
          if (node.classList?.contains('tooltip')) return false;
          if (node.classList?.contains('popover')) return false;
          return true;
        }
      };

      // Use dom-to-image to capture as PNG
      const imageData = await domtoimage.toPng(element, captureOptions);
      
      // Quality validation for executive reports
      const imageSizeKB = Math.round(imageData.length / 1024);
      console.log(`✅ Successfully captured ${elementId} with dom-to-image - Image size: ${imageSizeKB}KB`);
      
      // Validate image quality
      const minSizeKB = isExecutiveQuality ? 100 : 50;
      const maxSizeKB = isExecutiveQuality ? 5000 : 2000;
      
      if (imageSizeKB < minSizeKB) {
        console.warn(`⚠️ Image quality warning: ${elementId} size (${imageSizeKB}KB) below recommended minimum (${minSizeKB}KB) for ${isExecutiveQuality ? 'executive' : 'standard'} quality`);
      } else if (imageSizeKB > maxSizeKB) {
        console.warn(`⚠️ Image size warning: ${elementId} size (${imageSizeKB}KB) exceeds recommended maximum (${maxSizeKB}KB) - may impact performance`);
      } else {
        console.log(`✅ Image quality validated: ${elementId} meets ${isExecutiveQuality ? 'executive' : 'standard'} quality standards`);
      }
      
      return imageData;

    } catch (error) {
      // Use enhanced error handling with multiple recovery strategies
      return await this.handleCaptureError(elementId, error, { 
        backgroundColor: options?.backgroundColor,
        scale: options?.scale ? Math.max(1, options.scale - 1) : 1 // Reduce scale for fallback
      });
    }
  }

  // Advanced caching system for chart exports
  private chartCache = new Map<string, { data: string; timestamp: number; quality: string }>();
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
  private readonly MAX_CACHE_SIZE = 50; // Maximum cached items
  
  private getCacheKey(elementId: string, options?: any): string {
    const optionsHash = JSON.stringify(options || {});
    return `${elementId}_${btoa(optionsHash)}`;
  }
  
  private getCachedChart(cacheKey: string): string | null {
    const cached = this.chartCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.CACHE_DURATION) {
      console.log(`✅ Using cached chart: ${cacheKey.split('_')[0]}`);
      return cached.data;
    } else if (cached) {
      this.chartCache.delete(cacheKey);
    }
    return null;
  }
  
  private setCachedChart(cacheKey: string, data: string, quality: string): void {
    // Implement LRU cache by removing oldest entries
    if (this.chartCache.size >= this.MAX_CACHE_SIZE) {
      const oldestKey = this.chartCache.keys().next().value;
      this.chartCache.delete(oldestKey);
    }
    
    this.chartCache.set(cacheKey, {
      data,
      timestamp: Date.now(),
      quality
    });
    console.log(`💾 Cached chart: ${cacheKey.split('_')[0]} (${Math.round(data.length / 1024)}KB)`);
  }

  // React-PDF chart generation as alternative to dom-to-image
  private async generateChartWithReactPDF(elementId: string, chartData: any): Promise<string | null> {
    try {
      console.log(`🔄 Attempting react-pdf chart generation for ${elementId}...`);
      
      // This is a foundation for future react-pdf-charts integration
      // Currently returns null to fall back to dom-to-image method
      // TODO: Implement based on chart type and data structure
      
      const chartType = this.detectChartType(elementId);
      console.log(`📊 Detected chart type: ${chartType} for ${elementId}`);
      
      // Future implementation would create charts directly using react-pdf-charts
      // For now, we return null to use the existing dom-to-image method
      return null;
      
    } catch (error) {
      console.error(`❌ React-PDF chart generation failed for ${elementId}:`, error);
      return null;
    }
  }

  private detectChartType(elementId: string): string {
    if (elementId.includes('cashFlow') || elementId.includes('cash-flow')) return 'line';
    if (elementId.includes('performance') || elementId.includes('trends')) return 'bar';
    if (elementId.includes('gantt')) return 'gantt';
    if (elementId.includes('pie') || elementId.includes('donut')) return 'pie';
    if (elementId.includes('scatter')) return 'scatter';
    return 'unknown';
  }

  // Enhanced capture with caching and react-pdf fallback
  async captureChartAsImageCached(elementId: string, options?: {
    backgroundColor?: string;
    scale?: number;
    executiveQuality?: boolean;
    useCache?: boolean;
    chartData?: any;
  }): Promise<string | null> {
    const cacheKey = this.getCacheKey(elementId, options);
    
    // Check cache first if enabled
    if (options?.useCache !== false) {
      const cached = this.getCachedChart(cacheKey);
      if (cached) return cached;
    }
    
    try {
      // Attempt react-pdf chart generation for executive quality
      if (options?.executiveQuality && options?.chartData) {
        const reactPdfResult = await this.generateChartWithReactPDF(elementId, options.chartData);
        if (reactPdfResult) {
          this.setCachedChart(cacheKey, reactPdfResult, 'react-pdf');
          return reactPdfResult;
        }
      }
      
      // Fall back to enhanced dom-to-image capture
      const result = await this.captureChartAsImage(elementId, options);
      
      if (result && options?.useCache !== false) {
        this.setCachedChart(cacheKey, result, 'dom-to-image');
      }
      
      return result;
      
    } catch (error) {
      console.error(`❌ Cached capture failed for ${elementId}:`, error);
      return await this.handleCaptureError(elementId, error, options);
    }
  }

  generateGanttChartHTML(tasks: Task[], project: Project): string {
    const safeProjectName = this.sanitizeText(project.name || 'Project');
    if (!tasks || tasks.length === 0) {
      return `
      <div class="gantt-container">
        <div class="timeline-header">${safeProjectName} — No scheduled tasks</div>
      </div>`;
    }

    const startTimes = tasks.map((task) => new Date(task.startDate || project.startDate || Date.now()).getTime());
    const endTimes = tasks.map((task) => new Date(task.endDate || project.endDate || Date.now()).getTime());
    const projectStartTs = Math.min(...startTimes);
    const projectEndTs = Math.max(...endTimes);
    const totalDays = Math.max(1, Math.ceil((projectEndTs - projectStartTs) / (1000 * 60 * 60 * 24)));

    const taskRows = tasks.map((task) => {
      const startDate = new Date(task.startDate || project.startDate || Date.now());
      const endDate = new Date(task.endDate || project.endDate || Date.now());
      const duration = Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)));
      const offsetDays = Math.max(0, Math.ceil((startDate.getTime() - projectStartTs) / (1000 * 60 * 60 * 24)));
      const widthPercent = Math.max(2, (duration / totalDays) * 100);
      const leftPercent = Math.min(100, (offsetDays / totalDays) * 100);
      const isCritical = task.status === 'at-risk';
      const barClass = isCritical ? 'critical' : '';

      return `
        <div class="task-row">
          <div class="task-name">${this.sanitizeText(task.name || 'Unnamed Task')}</div>
          <div class="task-dates">${this.sanitizeText(startDate.toLocaleDateString())} - ${this.sanitizeText(endDate.toLocaleDateString())}</div>
          <div style="flex: 1; position: relative; height: 24px;">
            <div class="task-bar ${barClass}" style="width: ${widthPercent}%; left: ${leftPercent}%; position: absolute;"></div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="gantt-container">
        <div class="timeline-header">Project Timeline: ${this.sanitizeText(new Date(projectStartTs).toLocaleDateString())} - ${this.sanitizeText(new Date(projectEndTs).toLocaleDateString())}</div>
        ${taskRows}
      </div>
    `;
  }

  generateTaskGridHTML(tasks: Task[], project: Project): string {
    if (!tasks || tasks.length === 0) {
      return `
      <table>
        <thead>
          <tr>
            <th>Task Name</th>
            <th>Status</th>
            <th>Start Date</th>
            <th>End Date</th>
            <th>Duration</th>
            <th>Progress</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td colspan="7">${this.sanitizeText(project.name || 'Project')} — No tasks available</td>
          </tr>
        </tbody>
      </table>`;
    }

    const taskRows = tasks.map((task) => {
      const startDate = task.startDate ? new Date(task.startDate).toLocaleDateString() : 'Not set';
      const endDate = task.endDate ? new Date(task.endDate).toLocaleDateString() : 'Not set';
      const status = task.status || 'scheduled';
      const statusClass = `status-${status.replace(/\s+/g, '-').toLowerCase()}`;
      const progress = task.progressPercent !== undefined ? `${task.progressPercent}%` : '0%';
      const duration = (task as any).duration ?? 'Auto-calculated';
      const description = task.description ? `${task.description.substring(0, 50)}${task.description.length > 50 ? '…' : ''}` : 'No description';

      return `
        <tr>
          <td>${this.sanitizeText(task.name || 'Unnamed Task')}</td>
          <td class="${statusClass}">${this.sanitizeText(status)}</td>
          <td>${this.sanitizeText(startDate)}</td>
          <td>${this.sanitizeText(endDate)}</td>
          <td>${this.sanitizeText(duration)}</td>
          <td>${this.sanitizeText(progress)}</td>
          <td>${this.sanitizeText(description)}</td>
        </tr>
      `;
    }).join('');

    return `
      <table>
        <thead>
          <tr>
            <th>Task Name</th>
            <th>Status</th>
            <th>Start Date</th>
            <th>End Date</th>
            <th>Duration</th>
            <th>Progress</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          ${taskRows}
        </tbody>
      </table>
    `;
  }

  async requestServerPdf(html: string, filename: string): Promise<boolean> {
    try {
      const enqueueRes = await fetch('/api/exports/pdf/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html, filename })
      });
      if (!enqueueRes.ok) return false;
      const { jobId } = await enqueueRes.json();
      const ready = await this.pollServerPdfJob(jobId);
      if (!ready) return false;
      const downloadRes = await fetch(`/api/exports/pdf/jobs/${jobId}/download`);
      if (!downloadRes.ok) return false;
      const blob = await downloadRes.blob();
      this.downloadBlob(blob, filename);
      return true;
    } catch (error) {
      console.error('❌ Server PDF export failed:', error);
      return false;
    }
  }

  async saveImageAsPdf(imageData: string, options: ImagePdfOptions): Promise<void> {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ orientation: options.orientation, unit: 'mm', format: 'a4' });
    const pageWidth = options.orientation === 'landscape' ? 297 : 210;
    const pageHeight = options.orientation === 'landscape' ? 210 : 297;
    const margin = 12;
    const titleHeight = options.subtitle ? 18 : 12;

    const image = new Image();
    image.src = imageData;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Failed to load chart image for PDF export'));
    });

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(18);
    pdf.text(options.title, pageWidth / 2, margin, { align: 'center' });

    if (options.subtitle) {
      pdf.setFontSize(11);
      pdf.setFont('helvetica', 'normal');
      pdf.text(options.subtitle, pageWidth / 2, margin + 7, { align: 'center' });
    }

    const availableWidth = pageWidth - margin * 2;
    const availableHeight = pageHeight - margin * 2 - titleHeight;
    const scale = Math.min(availableWidth / image.width, availableHeight / image.height);
    const drawWidth = image.width * scale;
    const drawHeight = image.height * scale;
    const x = (pageWidth - drawWidth) / 2;
    const y = margin + titleHeight;

    pdf.addImage(imageData, 'PNG', x, y, drawWidth, drawHeight, undefined, 'FAST');
    pdf.save(options.filename);
  }

  // Preload charts for faster export
  async preloadChartsForExport(elementIds: string[], options?: any): Promise<void> {
    console.log(`🚀 Preloading ${elementIds.length} charts for export...`);
    
    const preloadPromises = elementIds.map(async (elementId) => {
      try {
        await this.captureChartAsImageCached(elementId, { ...options, useCache: true });
      } catch (error) {
        console.warn(`⚠️ Failed to preload chart: ${elementId}`, error);
      }
    });
    
    await Promise.all(preloadPromises);
    console.log(`✅ Chart preloading completed`);
  }
  
  // Clear cache when needed
  clearChartCache(): void {
    this.chartCache.clear();
    console.log(`🗑️ Chart cache cleared`);
  }
  
  // Get cache statistics
  getCacheStats(): { size: number; entries: Array<{ key: string; age: number; size: number }> } {
    const entries = Array.from(this.chartCache.entries()).map(([key, value]) => ({
      key: key.split('_')[0],
      age: Date.now() - value.timestamp,
      size: Math.round(value.data.length / 1024)
    }));
    
    return { size: this.chartCache.size, entries };
  }
  
  // Automatic chart discovery - finds all chart containers on current page
  discoverChartsOnPage(): Array<{ id: string; type: string; element: HTMLElement }> {
    const discoveredCharts: Array<{ id: string; type: string; element: HTMLElement }> = [];
    
    // Common chart container selectors and their types
    const chartSelectors = [
      // Recharts containers
      { selector: '[class*="recharts"]', type: 'recharts' },
      { selector: '.recharts-wrapper', type: 'recharts' },
      
      // Chart containers with IDs
      { selector: '[id*="chart"]', type: 'chart' },
      { selector: '[id*="Chart"]', type: 'chart' },
      { selector: '[id*="graph"]', type: 'graph' },
      { selector: '[id*="Graph"]', type: 'graph' },
      
      // Specific chart types
      { selector: '[id*="cash-flow"]', type: 'line' },
      { selector: '[id*="performance"]', type: 'bar' },
      { selector: '[id*="gantt"]', type: 'gantt' },
      { selector: '[id*="pie"]', type: 'pie' },
      { selector: '[id*="donut"]', type: 'donut' },
      { selector: '[id*="scatter"]', type: 'scatter' },
      { selector: '[id*="trend"]', type: 'line' },
      { selector: '[id*="forecast"]', type: 'line' },
      
      // Canvas-based charts
      { selector: 'canvas[id*="chart"]', type: 'canvas' },
      
      // SVG-based charts
      { selector: 'svg[id*="chart"]', type: 'svg' },
      
      // Data visualization libraries
      { selector: '.vis-network', type: 'network' },
      { selector: '.d3-chart', type: 'd3' },
      { selector: '.highcharts-container', type: 'highcharts' }
    ];
    
    chartSelectors.forEach(({ selector, type }) => {
      const elements = document.querySelectorAll(selector);
      elements.forEach((element) => {
        const htmlElement = element as HTMLElement;
        const id = htmlElement.id || this.generateChartId(htmlElement, type);
        
        // Check if element has actual chart content (SVG, Canvas, or significant size)
        if (this.isValidChartElement(htmlElement)) {
          discoveredCharts.push({
            id,
            type,
            element: htmlElement
          });
        }
      });
    });
    
    console.log(`🔍 Discovered ${discoveredCharts.length} charts on page:`, 
      discoveredCharts.map(c => ({ id: c.id, type: c.type })));
    
    return discoveredCharts;
  }
  
  private generateChartId(element: HTMLElement, type: string): string {
    // Generate a unique ID based on element position and content
    const rect = element.getBoundingClientRect();
    const position = `${Math.round(rect.top)}-${Math.round(rect.left)}`;
    return `auto-${type}-${position}`;
  }
  
  private isValidChartElement(element: HTMLElement): boolean {
    // Check if element contains actual chart content
    const hasId = !!element.id;
    const hasSize = element.offsetWidth > 100 && element.offsetHeight > 100;
    const hasSvg = element.querySelector('svg') !== null;
    const hasCanvas = element.querySelector('canvas') !== null;
    const hasChartClass = element.className.includes('chart') || 
                         element.className.includes('Chart') ||
                         element.className.includes('recharts');
    
    return hasId && hasSize && (hasSvg || hasCanvas || hasChartClass);
  }
  
  // Enhanced chart capture with automatic discovery
  async captureAllChartsOnPage(options?: { 
    executiveQuality?: boolean; 
    useCache?: boolean;
    filterTypes?: string[];
  }): Promise<{ [chartId: string]: string | null }> {
    const discoveredCharts = this.discoverChartsOnPage();
    let filteredCharts = discoveredCharts;
    
    // Filter by type if specified
    if (options?.filterTypes) {
      filteredCharts = discoveredCharts.filter(chart => 
        options.filterTypes!.includes(chart.type)
      );
    }
    
    console.log(`📸 Capturing ${filteredCharts.length} charts...`);
    
    const results: { [chartId: string]: string | null } = {};
    
    // Capture charts sequentially to avoid memory issues
    for (const chart of filteredCharts) {
      try {
        const imageData = await this.captureChartAsImageCached(chart.id, options);
        results[chart.id] = imageData;
        console.log(`✅ Captured chart: ${chart.id} (${chart.type})`);
      } catch (error) {
        console.error(`❌ Failed to capture chart: ${chart.id}`, error);
        results[chart.id] = null;
      }
    }
    
    return results;
  }

  // Capture Gantt chart from Schedule page
  async captureGanttFromSchedulePage(projectId: string): Promise<string | null> {
    try {
      console.log('🔄 Opening Schedule page in hidden iframe to capture Gantt chart...');
      
      // Create a hidden iframe to load the schedule page
      const iframe = document.createElement('iframe');
      iframe.style.position = 'absolute';
      iframe.style.left = '-9999px';
      iframe.style.width = '1200px';
      iframe.style.height = '800px';
      iframe.style.border = 'none';
      
      // Set the source to the schedule page
      const currentOrigin = window.location.origin;
      iframe.src = `${currentOrigin}/schedule/${projectId}`;
      
      document.body.appendChild(iframe);
      
      return new Promise((resolve) => {
        const timeout = setTimeout(() => {
          console.log('⏰ Timeout capturing Gantt chart');
          document.body.removeChild(iframe);
          resolve(null);
        }, 15000); // 15 second timeout
        
        iframe.onload = async () => {
          try {
            console.log('📄 Schedule page loaded in iframe');
            
            // Wait for the page to fully render
            await new Promise(resolve => setTimeout(resolve, 2000));
            
            const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
            if (!iframeDoc) {
              console.log('❌ Cannot access iframe document');
              clearTimeout(timeout);
              document.body.removeChild(iframe);
              resolve(null);
              return;
            }
            
            // Look for the Gantt button and click it
            console.log('🔍 Looking for Gantt chart button...');
            const viewButtons = iframeDoc.querySelectorAll('button');
            console.log(`📋 Found ${viewButtons.length} buttons on schedule page`);
            
            let found = false;
            for (const button of viewButtons) {
              console.log(`🔍 Button text: "${button.textContent}"`);
              if (button.textContent?.toLowerCase().includes('gantt') || 
                  button.textContent?.toLowerCase().includes('open') ||
                  button.getAttribute('data-value') === 'gantt') {
                console.log('🎯 Found Gantt button, clicking...');
                button.click();
                found = true;
                break;
              }
            }
            
            if (!found) {
              console.log('❌ Could not find Gantt chart button');
              clearTimeout(timeout);
              document.body.removeChild(iframe);
              resolve(null);
              return;
            }
            
            // Wait for dialog to open
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            // Look for the dialog content
            const dialogContent = iframeDoc.querySelector('[role="dialog"]') || 
                                 iframeDoc.querySelector('.gantt-dialog') ||
                                 iframeDoc.querySelector('div[data-state="open"]');
            
            if (!dialogContent) {
              console.log('❌ Could not find Gantt dialog');
              clearTimeout(timeout);
              document.body.removeChild(iframe);
              resolve(null);
              return;
            }
            
            console.log('🎯 Found Gantt dialog, capturing...');
            
            // Capture the dialog content using SVG export method
            const svgElements = (dialogContent as HTMLElement).querySelectorAll('svg');
            console.log(`📊 Found ${svgElements.length} SVG elements in Gantt dialog`);
            
            if (svgElements.length === 0) {
              console.log('❌ No SVG elements found in Gantt dialog');
              clearTimeout(timeout);
              document.body.removeChild(iframe);
              resolve(null);
              return;
            }
            
            // Get the largest SVG element
            const svgElement = Array.from(svgElements).reduce((largest, current) => {
              const largestArea = (largest?.getBoundingClientRect().width || 0) * (largest?.getBoundingClientRect().height || 0);
              const currentArea = current.getBoundingClientRect().width * current.getBoundingClientRect().height;
              return currentArea > largestArea ? current : largest;
            });
            
            // Serialize SVG to string
            const svgData = new XMLSerializer().serializeToString(svgElement);
            
            // Create canvas with high resolution
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              console.log('❌ Could not get canvas context');
              clearTimeout(timeout);
              document.body.removeChild(iframe);
              resolve(null);
              return;
            }
            
            const svgRect = svgElement.getBoundingClientRect();
            const canvasWidth = Math.max(svgRect.width, 800);
            const canvasHeight = Math.max(svgRect.height, 600);
            const scale = 2;
            
            canvas.width = canvasWidth * scale;
            canvas.height = canvasHeight * scale;
            ctx.scale(scale, scale);
            
            // Create blob and load image
            const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
            const url = URL.createObjectURL(svgBlob);
            
            const img = new Image();
            img.onload = () => {
              try {
                // Fill background
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvasWidth, canvasHeight);
                
                // Draw SVG
                ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
                
                // Convert to base64
                const imageData = canvas.toDataURL('image/png', 0.9);
                console.log('✅ Gantt chart captured successfully');
                
                // Cleanup
                URL.revokeObjectURL(url);
                clearTimeout(timeout);
                document.body.removeChild(iframe);
                resolve(imageData);
              } catch (error) {
                console.error('❌ Error processing Gantt SVG image:', error);
                URL.revokeObjectURL(url);
                clearTimeout(timeout);
                document.body.removeChild(iframe);
                resolve(null);
              }
            };
            
            img.onerror = () => {
              console.error('❌ Failed to load Gantt SVG as image');
              URL.revokeObjectURL(url);
              clearTimeout(timeout);
              document.body.removeChild(iframe);
              resolve(null);
            };
            
            img.src = url;
            
          } catch (error) {
            console.error('❌ Error capturing Gantt chart:', error);
            clearTimeout(timeout);
            document.body.removeChild(iframe);
            resolve(null);
          }
        };
        
        iframe.onerror = () => {
          console.log('❌ Error loading Schedule page');
          clearTimeout(timeout);
          document.body.removeChild(iframe);
          resolve(null);
        };
      });
      
    } catch (error) {
      console.error('❌ Failed to capture Gantt from Schedule page:', error);
      return null;
    }
  }

  // Capture Task Grid from Schedule page
  async captureTaskGridFromSchedulePage(projectId: string): Promise<string | null> {
    try {
      console.log('🔄 Opening Schedule page in hidden iframe to capture Task Grid...');

      // Create a hidden iframe to load the schedule page
      const iframe = document.createElement('iframe');
      iframe.style.position = 'absolute';
      iframe.style.left = '-9999px';
      iframe.style.width = '1200px';
      iframe.style.height = '800px';
      iframe.style.border = 'none';

      // Set the source to the schedule page
      const currentOrigin = window.location.origin;
      iframe.src = `${currentOrigin}/schedule/${projectId}`;

      document.body.appendChild(iframe);

      return new Promise((resolve) => {
        const timeout = setTimeout(() => {
          console.log('⏰ Timeout capturing Task Grid');
          document.body.removeChild(iframe);
          resolve(null);
        }, 15000); // 15 second timeout

        iframe.onload = async () => {
          try {
            console.log('📄 Schedule page loaded in iframe');

            // Wait for the page to fully render
            await new Promise(resolve => setTimeout(resolve, 2000));

            const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
            if (!iframeDoc) {
              console.log('❌ Cannot access iframe document');
              clearTimeout(timeout);
              document.body.removeChild(iframe);
              resolve(null);
              return;
            }

            // Look for the Task Grid button and click it if needed
            console.log('🔍 Looking for Task Grid...');
            const taskGridElement = iframeDoc.querySelector('#schedule-grid') as HTMLElement;
            if (!taskGridElement) {
              console.log('❌ Task Grid element not found');
              clearTimeout(timeout);
              document.body.removeChild(iframe);
              resolve(null);
              return;
            }

            console.log('📊 Found Task Grid element, capturing...');

            // Scroll the element into view
            taskGridElement.scrollIntoView({ block: 'center' });
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

            // Use html2canvas to capture the Task Grid
            const html2canvas = (window as any).html2canvas || (await import('html2canvas')).default;
            if (!html2canvas) {
              console.log('❌ html2canvas not available');
              clearTimeout(timeout);
              document.body.removeChild(iframe);
              resolve(null);
              return;
            }

            const canvas = await html2canvas(taskGridElement, {
              backgroundColor: '#ffffff',
              scale: 2,
              useCORS: true,
              allowTaint: true,
              width: taskGridElement.scrollWidth,
              height: taskGridElement.scrollHeight,
              scrollX: 0,
              scrollY: 0
            });

            const imageData = canvas.toDataURL('image/png', 0.9);
            console.log('✅ Task Grid captured successfully');

            // Cleanup
            clearTimeout(timeout);
            document.body.removeChild(iframe);
            resolve(imageData);

          } catch (error) {
            console.error('❌ Error capturing Task Grid:', error);
            clearTimeout(timeout);
            document.body.removeChild(iframe);
            resolve(null);
          }
        };

        iframe.onerror = () => {
          console.log('❌ Error loading Schedule page');
          clearTimeout(timeout);
          document.body.removeChild(iframe);
          resolve(null);
        };
      });

    } catch (error) {
      console.error('❌ Failed to capture Task Grid from Schedule page:', error);
      return null;
    }
  }

  // Generate CSV format report
  async generateCSV(data: ReportData): Promise<string> {
    const { project, tasks, earnedValueMetrics } = data;
    
    let csv = '';
    
    // Project Summary Section
    csv += `Project Report - ${project.name}\n`;
    csv += `Generated: ${new Date().toLocaleDateString()}\n\n`;
    
    // Executive Summary
    csv += `Executive Summary\n`;
    csv += `Budget,${project.totalBudget}\n`;
    csv += `Planned Value,${earnedValueMetrics?.plannedValue || 0}\n`;
    csv += `Earned Value,${earnedValueMetrics?.earnedValue || 0}\n`;
    csv += `Actual Cost,${earnedValueMetrics?.actualCost || 0}\n`;
    csv += `Schedule Performance Index,${earnedValueMetrics?.spi || 0}\n`;
    csv += `Cost Performance Index,${earnedValueMetrics?.cpi || 0}\n\n`;
    
    // Tasks Detail Section
    csv += `Task Details\n`;
    csv += `Task Name,Status,Start Date,End Date,Progress,Estimated Cost,Actual Cost,Budget Variance\n`;
    
    tasks.forEach(task => {
      const estimatedCost = parseFloat(task.estimatedCost || '0');
      const actualCost = parseFloat(task.actualCost || '0');
      const variance = ((actualCost - estimatedCost) / estimatedCost * 100).toFixed(1);
      
      csv += `"${task.name}",${task.status},${task.startDate},${task.endDate},${task.progressPercent}%,"$${estimatedCost.toLocaleString()}","$${actualCost.toLocaleString()}",${variance}%\n`;
    });
    
    return csv;
  }
  
  // Generate comprehensive JSON report
  async generateJSON(data: ReportData): Promise<string> {
    const { project, tasks, earnedValueMetrics, reportDate, reportType } = data;
    
    const report = {
      metadata: {
        generatedAt: new Date().toISOString(),
        reportDate,
        reportType,
        projectId: project.id,
        projectName: project.name
      },
      executive: {
        budget: parseFloat(project.totalBudget || '0'),
        plannedValue: earnedValueMetrics?.plannedValue || 0,
        earnedValue: earnedValueMetrics?.earnedValue || 0,
        actualCost: earnedValueMetrics?.actualCost || 0,
        scheduleVariance: (earnedValueMetrics?.earnedValue || 0) - (earnedValueMetrics?.plannedValue || 0),
        costVariance: (earnedValueMetrics?.earnedValue || 0) - (earnedValueMetrics?.actualCost || 0),
        spi: earnedValueMetrics?.spi || 0,
        cpi: earnedValueMetrics?.cpi || 0
      },
      tasks: tasks.map(task => ({
        id: task.id,
        name: task.name,
        status: task.status,
        progress: task.progressPercent,
        startDate: task.startDate,
        endDate: task.endDate,
        estimatedCost: parseFloat(task.estimatedCost || '0'),
        actualCost: parseFloat(task.actualCost || '0'),
        budgetVariance: {
          amount: parseFloat(task.actualCost || '0') - parseFloat(task.estimatedCost || '0'),
          percentage: ((parseFloat(task.actualCost || '0') - parseFloat(task.estimatedCost || '0')) / parseFloat(task.estimatedCost || '1') * 100)
        },
        riskLevel: this.calculateTaskRisk(task)
      })),
      summary: {
        totalTasks: tasks.length,
        completedTasks: tasks.filter(t => t.status === 'complete').length,
        activeTasks: tasks.filter(t => t.status === 'active').length,
        atRiskTasks: tasks.filter(t => t.status === 'at-risk').length,
        overallProgress: tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / tasks.length
      }
    };
    
    return JSON.stringify(report, null, 2);
  }
  
  // Generate comprehensive PDF-ready HTML content with Pendulum branding
  async generatePDFContent(data: ReportData): Promise<string> {
    const { project, tasks, earnedValueMetrics, reportType, chartsToInclude = [] } = data;
    
    console.log('📄 Generating PDF with:', {
      chartsToInclude: chartsToInclude,
      chartImagesAvailable: data.chartImages ? Object.keys(data.chartImages) : 'none',
      chartImagesSizes: data.chartImages ? Object.fromEntries(Object.entries(data.chartImages).map(([key, value]) => [key, value ? `${Math.round(value.length / 1024)}KB` : 'null'])) : 'none'
    });
    
    const currentDate = new Date();
    const exportDate = currentDate.toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
    const exportTime = currentDate.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit', 
      timeZoneName: 'short' 
    });

    const overallProgress = tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'complete').length;
    const activeTasks = tasks.filter(t => t.status === 'active').length;
    const atRiskTasks = tasks.filter(t => t.status === 'at-risk').length;
    const scheduledTasks = tasks.filter(t => t.status === 'scheduled').length;
    
    // Calculate budget metrics
    const totalBudget = parseFloat(project.totalBudget || '0');
    const totalEstimated = tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost || '0'), 0);
    const totalActual = tasks.reduce((sum, task) => sum + parseFloat(task.actualCost || '0'), 0);
    const budgetUtilization = totalBudget > 0 ? (totalActual / totalBudget * 100) : 0;
    const budgetRemaining = totalBudget - totalActual;
    
    // Calculate project duration
    const startDate = new Date(project.startDate);
    const endDate = new Date(project.endDate);
    const totalDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const elapsedDays = Math.ceil((currentDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const progressDays = Math.max(0, elapsedDays);
    const timeProgress = totalDays > 0 ? (progressDays / totalDays * 100) : 0;

    // EVM Calculations
    const plannedValue = earnedValueMetrics?.plannedValue || 0;
    const earnedValue = earnedValueMetrics?.earnedValue || 0;
    const actualCost = earnedValueMetrics?.actualCost || totalActual;
    const scheduleVariance = earnedValue - plannedValue;
    const costVariance = earnedValue - actualCost;
    const spi = earnedValueMetrics?.spi || (plannedValue > 0 ? earnedValue / plannedValue : 0);
    const cpi = earnedValueMetrics?.cpi || (actualCost > 0 ? earnedValue / actualCost : 0);
    
    return `
<!DOCTYPE html>
<html>
<head>
  <title>Project Report - ${project.name}</title>
  <meta charset="UTF-8">
  <style>
    @page {
      margin: 0.6in;
      size: A4;
    }
    
    @media print {
      body {
        margin: 0 !important;
        padding: 20px !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      
      .page-header {
        margin: -20px -20px 30px -20px !important;
        page-break-inside: avoid !important;
      }
      
      .section {
        page-break-inside: avoid !important;
      }
    }
    
    body { 
      font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif; 
      margin: 0; 
      padding: 16px;
      color: #1f2937;
      line-height: 1.5;
      background: #f9fafb;
    }
    
    .page-header {
      background: white;
      color: #1f2937;
      padding: 24px;
      margin: -16px -16px 24px -16px;
      text-align: center;
      position: relative;
      border-bottom: 1px solid #e5e7eb;
      box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);
    }
    
    .logo-section {
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 20px;
    }
    
    .logo {
      background: #f8f9fa;
      color: #333333;
      padding: 6px 12px;
      border-radius: 2px;
      font-size: 18px;
      font-weight: bold;
      margin-right: 12px;
      border: 1px solid #e5e5e5;
      letter-spacing: 0.2px;
    }
    
    .export-info {
      background: white;
      padding: 10px;
      border-radius: 2px;
      margin-top: 12px;
      text-align: left;
      border: 1px solid #e5e5e5;
    }
    
    .project-title {
      font-size: 32px;
      font-weight: bold;
      margin: 0;
      text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
    }
    
    .report-subtitle {
      font-size: 18px;
      margin: 5px 0 0 0;
      opacity: 0.9;
    }
    
    .content-wrapper {
      background: white;
      padding: 24px;
      border-radius: 8px;
      box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);
      margin-bottom: 16px;
    }
    
    .section {
      margin-bottom: 32px;
      page-break-inside: avoid;
    }
    
    .section-title {
      font-size: 18px;
      font-weight: 600;
      color: #1f2937;
      margin-bottom: 16px;
      padding-bottom: 8px;
      border-bottom: 1px solid #e5e7eb;
    }
    
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 16px;
      margin-bottom: 24px;
    }
    
    .metrics-grid-4 {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      margin-bottom: 24px;
    }
    
    /* Modern KPI Card Design - Matching Reports Page */
    .kpi-card {
      background: white;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 16px;
      box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06);
      min-height: 96px;
      display: flex;
      flex-direction: column;
      position: relative;
    }
    
    .kpi-card.schedule {
      border-left: 4px solid #3b82f6;
    }
    
    .kpi-card.cost {
      border-left: 4px solid #14b8a6;
    }
    
    .kpi-card.progress {
      border-left: 4px solid #8b5cf6;
    }
    
    .kpi-card.risk-low {
      border-left: 4px solid #10b981;
    }
    
    .kpi-card.risk-medium {
      border-left: 4px solid #f59e0b;
    }
    
    .kpi-card.risk-critical {
      border-left: 4px solid #ef4444;
    }
    
    .kpi-header {
      display: flex;
      justify-content: between;
      align-items: center;
      margin-bottom: 8px;
    }
    
    .kpi-label {
      font-size: 12px;
      font-weight: 500;
      color: #6b7280;
      flex: 1;
    }
    
    .kpi-badge {
      font-size: 12px;
      padding: 4px 12px;
      border-radius: 20px;
      border: 1px solid;
      font-weight: 500;
    }
    
    .kpi-badge.blue {
      background-color: #eff6ff;
      color: #1d4ed8;
      border-color: #bfdbfe;
    }
    
    .kpi-badge.teal {
      background-color: #f0fdfa;
      color: #047857;
      border-color: #99f6e4;
    }
    
    .kpi-badge.purple {
      background-color: #f5f3ff;
      color: #7c3aed;
      border-color: #c4b5fd;
    }
    
    .kpi-badge.green {
      background-color: #f0fdf4;
      color: #15803d;
      border-color: #bbf7d0;
    }
    
    .kpi-badge.orange {
      background-color: #fffbeb;
      color: #d97706;
      border-color: #fed7aa;
    }
    
    .kpi-badge.red {
      background-color: #fef2f2;
      color: #dc2626;
      border-color: #fecaca;
    }
    
    .kpi-value {
      font-size: 18px;
      font-weight: bold;
      color: #111827;
      margin-bottom: 4px;
      flex: 1;
    }
    
    .kpi-detail {
      font-size: 12px;
      color: #6b7280;
      margin: 0;
    }
    
    /* Legacy styles for compatibility */
    .metric-card-compact {
      border: 1px solid #e5e7eb;
      padding: 12px;
      border-radius: 8px;
      background: white;
      box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);
    }
    
    .metric-label-compact {
      font-size: 10px;
      color: #6b7280;
      font-weight: 500;
      margin-bottom: 4px;
      letter-spacing: 0.5px;
    }
    
    .metric-value-compact {
      font-size: 18px;
      font-weight: bold;
      color: #1f2937;
      margin-bottom: 3px;
    }
    
    .metric-subvalue {
      font-size: 10px;
      color: #9ca3af;
      margin: 0;
    }
    
    .metric-card {
      border: 1px solid #e5e7eb;
      padding: 16px;
      border-radius: 8px;
      background: white;
      box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);
    }
    
    .metric-title {
      font-size: 14px;
      font-weight: 500;
      color: #6b7280;
      margin-bottom: 8px;
    }
    
    .metric-value {
      font-size: 24px;
      font-weight: bold;
      color: #1f2937;
      margin-bottom: 5px;
    }
    
    .metric-detail {
      font-size: 12px;
      color: #9ca3af;
      margin: 4px 0;
      line-height: 1.4;
    }
    
    .evm-section {
      background: white;
      padding: 20px;
      border-radius: 8px;
      border: 1px solid #e5e7eb;
      box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);
      margin: 24px 0;
    }
    
    .evm-title {
      font-size: 18px;
      font-weight: 600;
      color: #1f2937;
      margin-bottom: 16px;
      text-align: center;
      padding-bottom: 8px;
      border-bottom: 1px solid #e5e7eb;
    }
    
    .evm-metrics {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
    }
    
    .evm-metrics-inline {
      display: flex;
      flex-wrap: wrap;
      gap: 15px;
      justify-content: center;
    }
    
    .evm-metric-inline {
      display: flex;
      align-items: baseline;
      gap: 4px;
    }
    
    .evm-label-inline {
      font-size: 9px;
      color: #666666;
      font-weight: bold;
    }
    
    .evm-value-inline {
      font-size: 14px;
      font-weight: bold;
      color: #1e3a8a;
    }
    
    .evm-metric {
      text-align: center;
      padding: 10px;
      background: white;
      border-radius: 2px;
      border: 1px solid #e5e5e5;
    }
    
    .evm-label {
      font-size: 9px;
      color: #666666;
      font-weight: bold;
      margin-bottom: 4px;
    }
    
    .evm-value {
      font-size: 16px;
      font-weight: bold;
      color: #1e3a8a;
    }
    
    .table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 10px;
      font-size: 10px;
    }
    
    .table th {
      background: #f8f9fa;
      border: 1px solid #e5e5e5;
      padding: 8px 6px;
      text-align: left;
      font-weight: bold;
      color: #333333;
      font-size: 9px;
    }
    
    .table td {
      border: 1px solid #e5e5e5;
      padding: 6px 6px;
      vertical-align: top;
      color: #333333;
    }
    
    .table tbody tr:nth-child(even) {
      background-color: #fafafa;
    }
    
    .status-complete {
      color: #333333;
      font-weight: bold;
      background: #f8f9fa;
      padding: 3px 6px;
      border-radius: 2px;
      font-size: 9px;
      border: 1px solid #e5e5e5;
    }
    
    .status-active {
      color: #333333;
      font-weight: bold;
      background: #f8f9fa;
      padding: 3px 6px;
      border-radius: 2px;
      font-size: 9px;
      border: 1px solid #cccccc;
    }
    
    .status-at-risk {
      color: #333333;
      font-weight: bold;
      background: #f8f9fa;
      padding: 3px 6px;
      border-radius: 2px;
      font-size: 9px;
      border: 1px solid #999999;
    }
    
    .status-scheduled {
      color: #666666;
      font-weight: normal;
      background: white;
      padding: 3px 6px;
      border-radius: 2px;
      font-size: 9px;
      border: 1px solid #e5e5e5;
    }
    
    .progress-bar {
      width: 100%;
      height: 3px;
      background: #e5e5e5;
      border-radius: 1px;
      overflow: hidden;
    }
    
    .progress-fill {
      height: 100%;
      background: #1e3a8a;
      transition: width 0.3s ease;
    }
    
    .risk-high { color: #333333; font-weight: bold; }
    .risk-medium { color: #666666; font-weight: bold; }
    .risk-low { color: #999999; font-weight: bold; }
    
    .variance-positive { color: #333333; font-weight: bold; }
    .variance-negative { color: #333333; font-weight: bold; }
    
    .footer {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e5e7eb;
      font-size: 12px;
      color: #6b7280;
      text-align: center;
    }
    
    .recommendations {
      background: #fafafa;
      border: 1px solid #e5e5e5;
      border-radius: 2px;
      padding: 12px;
      margin: 16px 0;
    }
    
    .recommendation-title {
      color: #333333;
      font-weight: bold;
      margin-bottom: 10px;
      font-size: 14px;
    }
    
    .recommendation-list {
      margin: 0;
      padding-left: 12px;
    }
    
    .recommendation-list li {
      margin-bottom: 6px;
      color: #666666;
      font-weight: normal;
      line-height: 1.3;
      font-size: 10px;
    }
  </style>
</head>
<body>
  <div class="page-header">
    <div class="logo-section">
      <div class="logo">ASTROLABE</div>
      <div>
        <h1 class="project-title">${project.name}</h1>
        <p class="report-subtitle">${reportType.charAt(0).toUpperCase() + reportType.slice(1)} Report</p>
      </div>
    </div>
    
    <div class="export-info">
      <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px;">
        <div>
          <strong>Export Date:</strong> ${exportDate}<br>
          <strong>Export Time:</strong> ${exportTime}<br>
          <strong>Report Type:</strong> ${reportType.charAt(0).toUpperCase() + reportType.slice(1)}
        </div>
        <div>
          <strong>Project Location:</strong> ${project.location || 'Not specified'}<br>
          <strong>Project Duration:</strong> ${totalDays} days<br>
          <strong>Time Elapsed:</strong> ${Math.min(progressDays, totalDays)} days (${Math.min(timeProgress, 100).toFixed(1)}%)
        </div>
      </div>
    </div>
  </div>

  ${chartsToInclude.includes('kpiMetrics') || chartsToInclude.length === 0 ? `
  <div class="content-wrapper">
    <div class="section">
      <h2 class="section-title">Executive Dashboard</h2>
      <!-- Modern KPI Cards - Matching Reports Page Design -->
    <div class="metrics-grid-4">
      <!-- Schedule Performance Card -->
      <div class="kpi-card schedule">
        <div class="kpi-header">
          <div class="kpi-label">Schedule Performance</div>
          <div class="kpi-badge blue">SPI: ${spi.toFixed(2)}</div>
        </div>
        <div class="kpi-value">
          ${spi >= 0.95 ? 'On Track' : spi >= 0.8 ? 'At Risk' : 'Critical Delay'}
        </div>
        <div class="kpi-detail">
          ${scheduleVariance > 0 ? `$${Math.round(Math.abs(scheduleVariance)).toLocaleString()} ahead` : 
            scheduleVariance < 0 ? `$${Math.round(Math.abs(scheduleVariance)).toLocaleString()} behind` : 'on schedule'}
        </div>
      </div>
      
      <!-- Cost Performance Card -->
      <div class="kpi-card cost">
        <div class="kpi-header">
          <div class="kpi-label">Cost Performance</div>
          <div class="kpi-badge teal">CPI: ${cpi.toFixed(2)}</div>
        </div>
        <div class="kpi-value">
          ${cpi >= 0.95 ? 'On Budget' : cpi >= 0.8 ? 'Over Budget' : 'Critical Overrun'}
        </div>
        <div class="kpi-detail">
          ${costVariance > 0 ? `$${Math.round(Math.abs(costVariance)).toLocaleString()} under` : 
            costVariance < 0 ? `$${Math.round(Math.abs(costVariance)).toLocaleString()} over` : 'on budget'}
        </div>
      </div>
      
      <!-- Project Progress Card -->
      <div class="kpi-card progress">
        <div class="kpi-header">
          <div class="kpi-label">Project Progress</div>
          <div class="kpi-badge purple">${Math.round((earnedValue / totalBudget) * 100)}%</div>
        </div>
        <div class="kpi-value">
          ${(() => {
            // IMPROVED LOGIC: Consider both progress AND schedule performance
            const earnedValuePercentage = Math.round((earnedValue / totalBudget) * 100);
            const currentDate = new Date();
            const overdueTasks = tasks.filter(task => {
              const endDate = new Date(task.endDate);
              return endDate < currentDate && (task.progressPercent || 0) < 100;
            }).length;
            
            // Calculate average task completion
            const avgTaskProgress = tasks.length > 0 ? 
              tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / tasks.length : 0;
            
            // INTELLIGENT STATUS DETERMINATION
            if (overdueTasks > 2 && spi < 0.8) {
              return 'At Risk';
            } else if (overdueTasks > 0 && spi < 0.9) {
              return 'Behind Schedule';
            } else if (avgTaskProgress >= 75 || earnedValuePercentage >= 60) {
              return 'On Track';
            } else if (avgTaskProgress >= 25 || earnedValuePercentage >= 15) {
              return 'Making Progress';
            } else {
              return 'Early Stage';
            }
          })()}
        </div>
        <div class="kpi-detail">
          ${(() => {
            const earnedValuePercentage = Math.round((earnedValue / totalBudget) * 100);
            const currentDate = new Date();
            const overdueTasks = tasks.filter(task => {
              const endDate = new Date(task.endDate);
              return endDate < currentDate && (task.progressPercent || 0) < 100;
            }).length;
            const avgTaskProgress = tasks.length > 0 ? 
              tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / tasks.length : 0;
            
            if (overdueTasks > 2 && spi < 0.8) {
              return `${overdueTasks} overdue tasks, SPI: ${spi.toFixed(2)}`;
            } else if (overdueTasks > 0 && spi < 0.9) {
              return `${overdueTasks} overdue task${overdueTasks > 1 ? 's' : ''}, declining performance`;
            } else if (avgTaskProgress >= 75 || earnedValuePercentage >= 60) {
              return `${avgTaskProgress.toFixed(0)}% avg task completion`;
            } else if (avgTaskProgress >= 25 || earnedValuePercentage >= 15) {
              return `${avgTaskProgress.toFixed(0)}% tasks in progress`;
            } else {
              return 'Work completed to date';
            }
          })()}
        </div>
      </div>
      
      <!-- Risk Level Card -->
      <div class="kpi-card ${(spi < 0.8 || cpi < 0.8) ? 'risk-critical' : (spi < 0.95 || cpi < 0.95) ? 'risk-medium' : 'risk-low'}">
        <div class="kpi-header">
          <div class="kpi-label">Risk Level</div>
          <div class="kpi-badge ${(spi < 0.8 || cpi < 0.8) ? 'red' : (spi < 0.95 || cpi < 0.95) ? 'orange' : 'green'}">
            SPI & CPI Analysis
          </div>
        </div>
        <div class="kpi-value">
          ${(spi < 0.8 || cpi < 0.8) ? 'Critical Risk' : (spi < 0.95 || cpi < 0.95) ? 'Medium Risk' : 'Low Risk'}
        </div>
        <div class="kpi-detail">
          ${(() => {
            const currentDate = new Date();
            const overdueTasks = tasks.filter(task => {
              const endDate = new Date(task.endDate);
              return endDate < currentDate && (task.progressPercent || 0) < 100;
            }).length;
            
            if ((spi < 0.8 || cpi < 0.8)) {
              const issues = [];
              if (spi < 0.8) issues.push(`Schedule: ${(spi * 100).toFixed(0)}% efficiency`);
              if (cpi < 0.8) issues.push(`Cost: ${(cpi * 100).toFixed(0)}% efficiency`);
              if (overdueTasks > 0) issues.push(`${overdueTasks} overdue tasks`);
              return issues.join(', ');
            } else if ((spi < 0.95 || cpi < 0.95)) {
              const concerns = [];
              if (spi < 0.95) concerns.push(`Schedule trending down (${(spi * 100).toFixed(0)}%)`);
              if (cpi < 0.95) concerns.push(`Cost concerns (${(cpi * 100).toFixed(0)}%)`);
              return concerns.join(', ') || 'Performance monitoring required';
            } else {
              return `Schedule: ${(spi * 100).toFixed(0)}%, Cost: ${(cpi * 100).toFixed(0)}% - Excellent`;
            }
          })()}
        </div>
      </div>
    </div>
  </div>
  ` : ''}

  <div class="evm-section">
    <div class="evm-title">Earned Value Management Analysis</div>
    <div class="evm-metrics-inline">
      <div class="evm-metric-inline">
        <span class="evm-label-inline">PV:</span>
        <span class="evm-value-inline">$${(plannedValue / 1000).toFixed(0)}K</span>
      </div>
      <div class="evm-metric-inline">
        <span class="evm-label-inline">EV:</span>
        <span class="evm-value-inline">$${(earnedValue / 1000).toFixed(0)}K</span>
      </div>
      <div class="evm-metric-inline">
        <span class="evm-label-inline">AC:</span>
        <span class="evm-value-inline">$${(actualCost / 1000).toFixed(0)}K</span>
      </div>
      <div class="evm-metric-inline">
        <span class="evm-label-inline">SV:</span>
        <span class="evm-value-inline variance-${scheduleVariance >= 0 ? 'positive' : 'negative'}">$${(scheduleVariance / 1000).toFixed(0)}K</span>
      </div>
      <div class="evm-metric-inline">
        <span class="evm-label-inline">CV:</span>
        <span class="evm-value-inline variance-${costVariance >= 0 ? 'positive' : 'negative'}">$${(costVariance / 1000).toFixed(0)}K</span>
      </div>
      <div class="evm-metric-inline">
        <span class="evm-label-inline">SPI:</span>
        <span class="evm-value-inline">${spi.toFixed(2)}</span>
      </div>
      <div class="evm-metric-inline">
        <span class="evm-label-inline">CPI:</span>
        <span class="evm-value-inline">${cpi.toFixed(2)}</span>
      </div>
    </div>
  </div>

  <div class="section">
    <h2 class="section-title">Detailed Task Analysis</h2>
    <table class="table">
      <thead>
        <tr>
          <th style="width: 25%;">Task Name</th>
          <th style="width: 12%;">Status</th>
          <th style="width: 8%;">Progress</th>
          <th style="width: 12%;">Start Date</th>
          <th style="width: 12%;">End Date</th>
          <th style="width: 12%;">Est. Cost</th>
          <th style="width: 12%;">Actual Cost</th>
          <th style="width: 7%;">Variance</th>
        </tr>
      </thead>
      <tbody>
        ${tasks.map(task => {
          const estimatedCost = parseFloat(task.estimatedCost || '0');
          const actualCost = parseFloat(task.actualCost || '0');
          const variance = estimatedCost > 0 ? ((actualCost - estimatedCost) / estimatedCost * 100).toFixed(1) : '0';
          const taskRisk = this.calculateTaskRisk(task);
          
          return `
            <tr>
              <td>
                <strong style="font-size: 10px;">${task.name}</strong>
                <div style="font-size: 9px; color: #6b7280; margin-top: 2px;">
                  ${task.description || 'No description available'}
                </div>
              </td>
              <td><span class="status-${task.status}">${task.status.toUpperCase()}</span></td>
              <td>
                <div style="margin-bottom: 2px; font-size: 9px;">${task.progressPercent}%</div>
                <div class="progress-bar">
                  <div class="progress-fill" style="width: ${task.progressPercent}%;"></div>
                </div>
              </td>
              <td>${new Date(task.startDate).toLocaleDateString()}</td>
              <td>${new Date(task.endDate).toLocaleDateString()}</td>
              <td>$${estimatedCost.toLocaleString()}</td>
              <td>$${actualCost.toLocaleString()}</td>
              <td class="variance-${parseFloat(variance) >= 0 ? 'negative' : 'positive'}">${variance}%</td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
  </div>

  ${atRiskTasks > 0 || spi < 0.9 || cpi < 0.9 ? `
  <div class="recommendations">
    <div class="recommendation-title">Strategic Recommendations</div>
    <ul class="recommendation-list">
      ${atRiskTasks > 0 ? `<li><strong>Risk Mitigation:</strong> ${atRiskTasks} task${atRiskTasks > 1 ? 's are' : ' is'} at risk. Consider resource reallocation or timeline adjustments.</li>` : ''}
      ${spi < 0.9 ? `<li><strong>Schedule Recovery:</strong> SPI of ${spi.toFixed(3)} indicates schedule delays. Implement fast-tracking or crashing techniques.</li>` : ''}
      ${cpi < 0.9 ? `<li><strong>Cost Control:</strong> CPI of ${cpi.toFixed(3)} shows cost overruns. Review budget allocations and spending patterns.</li>` : ''}
      ${budgetUtilization > 80 ? `<li><strong>Budget Alert:</strong> ${budgetUtilization.toFixed(1)}% of budget utilized. Monitor remaining costs closely.</li>` : ''}
      ${overallProgress < timeProgress - 10 ? `<li><strong>Performance Gap:</strong> Work completion (${overallProgress.toFixed(1)}%) is behind time progress (${timeProgress.toFixed(1)}%).</li>` : ''}
    </ul>
  </div>
  ` : ''}

  ${(() => {
    console.log('🔍 CHECKING: chartsToInclude.includes("cashFlowForecast"):', chartsToInclude.includes('cashFlowForecast'));
    console.log('🔍 CHECKING: chartsToInclude array:', chartsToInclude);
    console.log('🔍 CHECKING: data.chartImages?.cashFlowForecast exists:', !!data.chartImages?.cashFlowForecast);
    return chartsToInclude.includes('cashFlowForecast');
  })() ? `
  <div class="section">
    <h2 class="section-title">Cash Flow Forecast</h2>
    <div style="background: #f8f9fa; padding: 20px; border-radius: 4px; border: 1px solid #e5e5e5; margin: 16px 0;">
      <div style="text-align: center; margin-bottom: 16px;">
        <h3 style="color: #1e3a8a; font-size: 18px; margin: 0;">Cash Flow Analysis</h3>
        <p style="color: #666666; font-size: 12px; margin: 8px 0 0 0;">Projected cash flow based on current progress and budget allocation</p>
      </div>
      
      <!-- Cash Flow Chart -->
      <div style="background: white; padding: 20px; border-radius: 4px; border: 1px solid #e5e5e5; text-align: center;">
        ${data.chartImages?.cashFlowForecast ? `
          <img src="${data.chartImages.cashFlowForecast}" alt="Cash Flow Forecast Chart" style="max-width: 100%; height: auto; border-radius: 4px;" />
        ` : `
          <p style="color: #666666; padding: 40px;">Cash Flow Forecast chart will appear here</p>
        `}
      </div>
    </div>
  </div>
  ` : ''}

  ${chartsToInclude.includes('performanceIntelligence') ? `
  <div class="section">
    <h2 class="section-title">Performance Intelligence Dashboard</h2>
    
    <!-- Performance Trends Chart -->
    ${data.chartImages?.performanceTrends ? `
    <div style="background: #f8f9fa; padding: 20px; border-radius: 4px; border: 1px solid #e5e5e5; margin: 16px 0;">
      <div style="text-align: center; margin-bottom: 16px;">
        <h3 style="color: #1e3a8a; font-size: 18px; margin: 0;">Performance Trends Analysis</h3>
        <p style="color: #666666; font-size: 12px; margin: 8px 0 0 0;">Schedule and Cost Performance Index trends over time</p>
      </div>
      <div style="background: white; padding: 20px; border-radius: 4px; border: 1px solid #e5e5e5; text-align: center;">
        <img src="${data.chartImages.performanceTrends}" alt="Performance Trends Chart" style="max-width: 100%; height: auto; border-radius: 4px;" />
      </div>
    </div>
    ` : ''}
    
    <!-- Performance Forecasting -->
    ${data.chartImages?.performanceForecasting ? `
    <div style="background: #f8f9fa; padding: 20px; border-radius: 4px; border: 1px solid #e5e5e5; margin: 16px 0;">
      <div style="text-align: center; margin-bottom: 16px;">
        <h3 style="color: #1e3a8a; font-size: 18px; margin: 0;">Predictive Analytics & Forecasting</h3>
        <p style="color: #666666; font-size: 12px; margin: 8px 0 0 0;">Timeline, budget, and risk forecasting based on current performance</p>
      </div>
      <div style="background: white; padding: 20px; border-radius: 4px; border: 1px solid #e5e5e5; text-align: center;">
        <img src="${data.chartImages.performanceForecasting}" alt="Performance Forecasting" style="max-width: 100%; height: auto; border-radius: 4px;" />
      </div>
    </div>
    ` : ''}
  </div>
  ` : ''}

  ${chartsToInclude.includes('ganttChart') ? `
  <div class="section">
    <h2 class="section-title">Project Schedule (Gantt Chart)</h2>
    <div style="background: #f8f9fa; padding: 20px; border-radius: 4px; border: 1px solid #e5e5e5; margin: 16px 0;">
      <div style="text-align: center; margin-bottom: 16px;">
        <h3 style="color: #1e3a8a; font-size: 18px; margin: 0;">Project Timeline Overview</h3>
        <p style="color: #666666; font-size: 12px; margin: 8px 0 0 0;">Task schedule and milestone tracking</p>
      </div>
      
      <!-- Gantt Chart -->
      <div style="background: white; padding: 20px; border-radius: 4px; border: 1px solid #e5e5e5; text-align: center;">
        ${data.chartImages?.ganttChart ? `
          <img src="${data.chartImages.ganttChart}" alt="Gantt Chart" style="max-width: 100%; height: auto; border-radius: 4px;" />
        ` : `
          <p style="color: #666666; padding: 40px;">Gantt Chart will appear here</p>
        `}
      </div>
    </div>
  </div>
  ` : ''}

  <div class="footer">
    <p><strong>Pendulum</strong> - Advanced Construction Project Management Platform</p>
    <p>Report generated on ${exportDate} at ${exportTime} | Confidential & Proprietary</p>
    <p>This report contains ${tasks.length} tasks with ${completedTasks} completed, ${activeTasks} active, ${atRiskTasks} at-risk, and ${scheduledTasks} scheduled.</p>
  </div>
</body>
</html>`;
  }
  
  // Calculate task risk level for reporting
  private calculateTaskRisk(task: Task): 'low' | 'medium' | 'high' | 'critical' {
    const progress = task.progressPercent || 0;
    const estimatedCost = parseFloat(task.estimatedCost || '0');
    const actualCost = parseFloat(task.actualCost || '0');
    const costVariance = estimatedCost > 0 ? ((actualCost - estimatedCost) / estimatedCost * 100) : 0;
    
    if (costVariance > 30 || (task.status === 'at-risk' && progress < 50)) return 'critical';
    if (costVariance > 20 || task.status === 'at-risk') return 'high';
    if (costVariance > 15 || progress < 80) return 'medium';
    return 'low';
  }
  
  // Download file helper
  downloadFile(content: string, filename: string, mimeType: string = 'text/plain') {
    const blob = new Blob([content], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }
  
  // Main export function
  async exportReport(data: ReportData, options: ExportOptions): Promise<void> {
    const { format, reportType } = options;
    const timestamp = new Date().toISOString().split('T')[0];
    const filename = `${data.project.name}_${reportType}_report_${timestamp}`;
    
    try {
      console.log(`🚀 Starting export: ${format} format, ${reportType} report type`);
      
      switch (format) {
        case 'csv':
          console.log('📊 Generating CSV export...');
          const csvContent = await this.generateCSV(data);
          this.downloadFile(csvContent, `${filename}.csv`, 'text/csv');
          console.log('✅ CSV export completed');
          break;
          
        case 'json':
          console.log('📄 Generating JSON export...');
          const jsonContent = await this.generateJSON(data);
          this.downloadFile(jsonContent, `${filename}.json`, 'application/json');
          console.log('✅ JSON export completed');
          break;
          
        case 'pdf':
          console.log('📋 Generating PDF export...');
          const htmlContent = await this.generatePDFContent(data);
          
          // Improved PDF generation method
          try {
            // Method 1: Try using jsPDF if available
            if (typeof window !== 'undefined' && (window as any).jsPDF) {
              console.log('📄 Using jsPDF for PDF generation...');
              const { jsPDF } = (window as any);
              const doc = new jsPDF();
              doc.html(htmlContent, {
                callback: function(doc: any) {
                  doc.save(`${filename}.pdf`);
                },
                x: 10,
                y: 10
              });
            } else {
              // Method 2: Fallback to print method with better error handling
              console.log('🖨️ Using print method for PDF generation...');
              const printWindow = window.open('', '_blank', 'width=1024,height=768,scrollbars=yes,resizable=yes');
              
              if (printWindow) {
                printWindow.document.write(`
                  <!DOCTYPE html>
                  <html>
                  <head>
                    <title>${data.project.name} - ${reportType} Report</title>
                    <meta charset="utf-8">
                    <style>
                      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                      html, body { background: #ffffff !important; }
                      body { font-family: Arial, sans-serif; margin: 20px; color: #111827; }
                      img { image-rendering: -webkit-optimize-contrast; }
                      .section { page-break-inside: avoid; }
                      @media print {
                        body { margin: 0; }
                        .no-print { display: none; }
                        .section { break-inside: avoid; }
                      }
                    </style>
                  </head>
                  <body>
                    ${htmlContent}
                    <div class="no-print" style="position: fixed; top: 10px; right: 10px; z-index: 1000;">
                      <button onclick="window.print()" style="padding: 10px 20px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">
                        Print to PDF
                      </button>
                      <button onclick="window.close()" style="padding: 10px 20px; background: #6c757d; color: white; border: none; border-radius: 4px; cursor: pointer; margin-left: 10px;">
                        Close
                      </button>
                    </div>
                  </body>
                  </html>
                `);
                printWindow.document.close();
                
                // Wait for images to load before printing for color accuracy
                const waitForImages = () => new Promise<void>((resolve) => {
                  const imgs = Array.from(printWindow!.document.images || []);
                  if (imgs.length === 0) return resolve();
                  let loaded = 0;
                  imgs.forEach((img) => {
                    if ((img as any).complete) {
                      loaded++;
                      if (loaded === imgs.length) resolve();
                    } else {
                      img.addEventListener('load', () => { loaded++; if (loaded === imgs.length) resolve(); });
                      img.addEventListener('error', () => { loaded++; if (loaded === imgs.length) resolve(); });
                    }
                  });
                });
                waitForImages().then(() => {
                  setTimeout(() => {
                    if (printWindow && !printWindow.closed) {
                      printWindow.focus();
                      printWindow.print();
                    }
                  }, 200);
                });
              } else {
                throw new Error('Failed to open print window - popup blocker may be active');
              }
            }
          } catch (pdfError) {
            console.error('PDF generation failed:', pdfError);
            
            // Method 3: Final fallback - download as HTML
            console.log('📄 Falling back to HTML download...');
            this.downloadFile(htmlContent, `${filename}.html`, 'text/html');
            throw new Error('PDF generation failed. HTML version downloaded instead. Please use browser print function to save as PDF.');
          }
          console.log('✅ PDF export completed');
          break;
          
        default:
          throw new Error(`Unsupported format: ${format}`);
      }
    } catch (error) {
      console.error('Export failed:', error);
      throw error;
    }
  }
}

export const exportService = new ExportService();
