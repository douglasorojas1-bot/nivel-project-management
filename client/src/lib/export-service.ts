/**
 * Enterprise PDF generation service handling HTML-to-Canvas sanitization, polling for server jobs, and blob management.
 *
 * Note: Handles cross-browser compatibility and large-format printing logic.
 */
// Enhanced Reporting and Export Service
// Lightweight implementation for generating various report formats

import { Task, Project } from '@shared/schema';
import { centsToMoney, parseMoneyToCents } from '@shared/money-utils';
import {
  computeCostPerformanceIndex,
  computeSchedulePerformanceIndex,
  describeSchedulePerformance,
  explainSchedulePerformance,
} from './earned-value-performance';
import { svgAsDataUri, svgAsPngUri } from 'save-svg-as-png';
import { getTaskStatus } from '@/lib/task-status';


export interface ReportData {
  project: Project;
  tasks: Task[];
  earnedValueMetrics: any;
  currentApprovedBudget?: number; // CO-adjusted budget (BAC + approved COs)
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
const SERVER_PDF_TIMEOUT_MS = 60_000;

class ExportService {
  private parseMoney(input: unknown): number {
    return centsToMoney(parseMoneyToCents(input));
  }

  private sumMoney(values: unknown[]): number {
    const totalCents = values.reduce<number>(
      (sum, value) => sum + parseMoneyToCents(value),
      0,
    );
    return centsToMoney(totalCents);
  }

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
    const anchor = document.createElement('a') as HTMLAnchorElement;
    const domAnchor =
      anchor instanceof Node
        ? anchor
        : (document.createElementNS('http://www.w3.org/1999/xhtml', 'a') as unknown as HTMLAnchorElement);

    anchor.href = url;
    anchor.download = filename;
    if (domAnchor !== anchor) {
      domAnchor.setAttribute('href', url);
      domAnchor.setAttribute('download', filename);
    }

    let appended = false;
    if (document.body && typeof document.body.appendChild === 'function') {
      try {
        document.body.appendChild(domAnchor as unknown as Node);
        appended = true;
      } catch (error) {
        console.warn('⚠️ Unable to append download anchor to DOM:', error);
      }
    }

    if (typeof anchor.click === 'function') {
      anchor.click();
    } else if (typeof (domAnchor as any).click === 'function') {
      (domAnchor as any).click();
    }

    window.URL.revokeObjectURL(url);

    if (appended && document.body && typeof document.body.removeChild === 'function') {
      try {
        document.body.removeChild(domAnchor as unknown as Node);
      } catch (error) {
        console.warn('⚠️ Unable to remove download anchor from DOM:', error);
      }
    }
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
  
  private async generatePdfWithReactPdf(data: ReportData): Promise<Blob> {
    const [reactPdfModule, reportDocumentModule, reactModule] = await Promise.all([
      import('@react-pdf/renderer'),
      import('./pdf/report-document'),
      import('react'),
    ]);

    const pdfFactory = reactPdfModule.pdf;
    if (typeof pdfFactory !== 'function') {
      throw new Error('React PDF renderer did not provide pdf factory');
    }

    const ReportDocument = reportDocumentModule.ReportDocument;
    const createElement = reactModule.createElement ?? reactModule.default?.createElement;
    if (!createElement) {
      throw new Error('React createElement is unavailable for PDF generation');
    }
    const element = createElement(ReportDocument, { data });
    const instance = pdfFactory(element as any);
    return await instance.toBlob();
  }

  async exportVectorPdf(data: ReportData, filename: string): Promise<boolean> {
    try {
      const blob = await this.generatePdfWithReactPdf(data);
      this.downloadBlob(blob, filename);
      return true;
    } catch (error) {
      console.warn('Vector PDF export failed:', error);
      return false;
    }
  }

  private async renderReactPdfDocument(
    componentModulePromise: Promise<any>,
    componentName: string,
    props: Record<string, unknown>
  ): Promise<Blob> {
    const [reactPdfModule, componentModule, reactModule] = await Promise.all([
      import('@react-pdf/renderer'),
      componentModulePromise,
      import('react'),
    ]);

    const pdfFactory = reactPdfModule.pdf;
    if (typeof pdfFactory !== 'function') {
      throw new Error('React PDF renderer did not provide pdf factory');
    }

    const Component = componentModule[componentName] || componentModule.default;
    if (!Component) {
      throw new Error('Unable to resolve PDF component');
    }

    const createElement = reactModule.createElement ?? reactModule.default?.createElement;
    if (!createElement) {
      throw new Error('React createElement is unavailable for PDF generation');
    }

    const element = createElement(Component, props);
    const instance = pdfFactory(element as any);
    return await instance.toBlob();
  }

  async exportVectorGantt(project: Project, tasks: Task[], filename: string): Promise<boolean> {
    try {
      const blob = await this.renderReactPdfDocument(import('./pdf/gantt-document'), 'GanttDocument', { project, tasks });
      this.downloadBlob(blob, filename);
      return true;
    } catch (error) {
      console.warn('Vector Gantt export failed:', error);
      return false;
    }
  }

  async exportVectorTaskGrid(project: Project, tasks: Task[], filename: string): Promise<boolean> {
    try {
      const blob = await this.renderReactPdfDocument(import('./pdf/task-grid-document'), 'TaskGridDocument', { project, tasks });
      this.downloadBlob(blob, filename);
      return true;
    } catch (error) {
      console.warn('Vector Task Grid export failed:', error);
      return false;
    }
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

  private inlineSvgComputedStyles(original: Element, clone: Element): void {
    if (!(original instanceof Element) || !(clone instanceof Element)) {
      return;
    }

    const computed = window.getComputedStyle(original);
    const properties = [
      'font-family',
      'font-size',
      'font-weight',
      'font-style',
      'text-anchor',
      'alignment-baseline',
      'dominant-baseline',
      'letter-spacing',
      'fill',
      'fill-opacity',
      'stroke',
      'stroke-width',
      'stroke-linecap',
      'stroke-linejoin',
      'stroke-dasharray',
      'stroke-opacity',
      'color',
      'opacity'
    ];

    properties.forEach((prop) => {
      const value = computed.getPropertyValue(prop);
      if (value && value !== 'initial' && value !== 'none' && value !== 'normal' && value !== 'auto') {
        clone.setAttribute(prop, value);
      }
    });

    const inlineStyle = original.getAttribute('style');
    if (inlineStyle && !clone.getAttribute('style')) {
      clone.setAttribute('style', inlineStyle);
    }

    const originalChildren = original.children;
    const cloneChildren = clone.children;
    const length = Math.min(originalChildren.length, cloneChildren.length);
    for (let i = 0; i < length; i++) {
      this.inlineSvgComputedStyles(originalChildren[i], cloneChildren[i]);
    }
  }

  private buildSvgDataUrlFromElement(
    container: HTMLElement,
    svgElements: NodeListOf<SVGSVGElement>,
    backgroundColor?: string
  ): string | null {
    if (!svgElements || svgElements.length === 0) {
      return null;
    }

    const containerRect = container.getBoundingClientRect();
    if (containerRect.width === 0 || containerRect.height === 0) {
      return null;
    }

    try {
      const wrapper = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      wrapper.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      wrapper.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
      wrapper.setAttribute('width', `${containerRect.width}`);
      wrapper.setAttribute('height', `${containerRect.height}`);
      wrapper.setAttribute('viewBox', `0 0 ${containerRect.width} ${containerRect.height}`);

      if (backgroundColor) {
        const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        bgRect.setAttribute('width', '100%');
        bgRect.setAttribute('height', '100%');
        bgRect.setAttribute('fill', backgroundColor);
        wrapper.appendChild(bgRect);
      }

      svgElements.forEach((svg) => {
        const clone = svg.cloneNode(true) as SVGSVGElement;
        const svgRect = svg.getBoundingClientRect();
        const translatedGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        const offsetX = svgRect.left - containerRect.left;
        const offsetY = svgRect.top - containerRect.top;
        translatedGroup.setAttribute('transform', `translate(${offsetX}, ${offsetY})`);

        if (!clone.getAttribute('xmlns')) {
          clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        }
        if (!clone.getAttribute('xmlns:xlink')) {
          clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
        }
        if (!clone.getAttribute('width')) {
          clone.setAttribute('width', `${svgRect.width}`);
        }
        if (!clone.getAttribute('height')) {
          clone.setAttribute('height', `${svgRect.height}`);
        }
        if (!clone.getAttribute('viewBox')) {
          clone.setAttribute('viewBox', `0 0 ${svgRect.width} ${svgRect.height}`);
        }

        this.inlineSvgComputedStyles(svg, clone);

        translatedGroup.appendChild(clone);
        wrapper.appendChild(translatedGroup);
      });

      const serializer = new XMLSerializer();
      let svgString = serializer.serializeToString(wrapper);
      if (!svgString.startsWith('<?xml')) {
        svgString = `<?xml version="1.0" encoding="UTF-8"?>${svgString}`;
      }

      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
    } catch (error) {
      console.error('❌ Unable to serialize SVG for export:', error);
      return null;
    }
  }

  private decodeSvgDataUrl(dataUrl: string): string {
    try {
      const commaIndex = dataUrl.indexOf(',');
      if (commaIndex === -1) {
        throw new Error('Invalid SVG data URL format');
      }
      const metadata = dataUrl.slice(0, commaIndex);
      const encoded = dataUrl.slice(commaIndex + 1);
      let decoded: string;
      if (/;base64/i.test(metadata)) {
        if (typeof atob === 'function') {
          decoded = atob(encoded);
        } else if (typeof Buffer !== 'undefined') {
          decoded = Buffer.from(encoded, 'base64').toString('utf-8');
        } else {
          throw new Error('Base64 decoding not available in this environment');
        }
      } else {
        decoded = decodeURIComponent(encoded);
      }
      return decoded.replace(/^\s*<\?xml[^>]*>\s*/i, '');
    } catch (error) {
      console.error('❌ Failed to decode SVG data URL:', error);
      throw error;
    }
  }

  private sanitizeSvgForCanvg(svgMarkup: string): string | null {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(svgMarkup, 'image/svg+xml');
      const parseError = doc.querySelector('parsererror');
      if (parseError) {
        console.warn('⚠️ SVG sanitization aborted: parse error detected');
        return svgMarkup;
      }

      const styleElements = doc.querySelectorAll('style');
      styleElements.forEach((styleEl) => {
        try {
          const cssText = styleEl.textContent ?? '';
          const sanitizer = document.createElementNS('http://www.w3.org/2000/svg', 'style');
          sanitizer.textContent = '';

          const rules = cssText
            .split('}')
            .map((rule) => rule.trim())
            .filter(Boolean)
            .map((rule) => `${rule}}`);

          const safeRules: string[] = [];
          rules.forEach((rule) => {
            const match = rule.match(/^([^{]+)\{([\s\S]*)\}$/);
            if (!match) return;
            let selectors = match[1];
            const declarations = match[2];

            selectors = selectors
              .replace(/\:where\(([^()]*?)\)/g, '$1')
              .replace(/\:is\(([^()]*?)\)/g, '$1');

            const selectorList = selectors
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
              .filter((selector) => {
                if (selector.includes('[class~=') && selector.includes('*)')) {
                  return false;
                }
                try {
                  doc.querySelector(selector);
                  return true;
                } catch {
                  return false;
                }
              });

            if (selectorList.length === 0) return;
            safeRules.push(`${selectorList.join(', ')} {${declarations}`);
          });

          styleEl.textContent = safeRules.join('\n');
        } catch (styleError) {
          console.warn('⚠️ Failed to sanitize a style block, skipping it', styleError);
          styleEl.textContent = '';
        }
      });

      const serialize = new XMLSerializer();
      return serialize.serializeToString(doc.documentElement);
    } catch (error) {
      console.warn('⚠️ SVG sanitization failed, returning original markup', error);
      return svgMarkup;
    }
  }

  private cleanExportSvgMarkup(svgMarkup: string): string {
    if (typeof svgMarkup !== 'string') return '';

    return svgMarkup
      .replace(/<\?xml[\s\S]*?\?>/gi, '')
      .replace(/<!DOCTYPE[\s\S]*?\]>/gi, '')
      .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .trim();
  }

  private isSvgDataUrl(dataUrl?: string | null): boolean {
    return typeof dataUrl === 'string' && dataUrl.startsWith('data:image/svg+xml');
  }

  private async loadImageElement(dataUrl: string): Promise<HTMLImageElement> {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Failed to load image data for export'));
      image.src = dataUrl;
    });
  }

  private async convertSvgDataUrlToPng(
    svgDataUrl: string,
    options?: { scale?: number; backgroundColor?: string }
  ): Promise<string> {
    const [, encoded] = svgDataUrl.split(',');
    const svgMarkup = encoded ? decodeURIComponent(encoded) : '';
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgMarkup, 'image/svg+xml');
    const svgEl = doc.documentElement as unknown as SVGSVGElement;

    const viewBoxAttr = svgEl.getAttribute('viewBox');
    const widthAttr = svgEl.getAttribute('width');
    const heightAttr = svgEl.getAttribute('height');

    let width = widthAttr ? parseFloat(widthAttr) : undefined;
    let height = heightAttr ? parseFloat(heightAttr) : undefined;

    if ((!width || !height) && viewBoxAttr) {
      const viewBoxParts = viewBoxAttr.split(/[ ,]+/).map((part) => parseFloat(part));
      if (viewBoxParts.length === 4) {
        width = width ?? viewBoxParts[2];
        height = height ?? viewBoxParts[3];
      }
    }

    if (!width || !height) {
      const image = await this.loadImageElement(svgDataUrl);
      width = image.naturalWidth || image.width || 1024;
      height = image.naturalHeight || image.height || 768;
    }

    const maxDimension = Math.max(width, height);
    const targetScale = options?.scale ?? Math.min(4, Math.max(2, 4096 / Math.max(1, maxDimension)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * targetScale);
    canvas.height = Math.round(height * targetScale);
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas context unavailable while converting SVG');
    }

    context.fillStyle = options?.backgroundColor || '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    const image = await this.loadImageElement(svgDataUrl);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    return canvas.toDataURL('image/png', 0.98);
  }

  private findPrimarySvgIndex(svgElements: NodeListOf<SVGSVGElement>): number {
    if (!svgElements || svgElements.length === 0) {
      return -1;
    }

    const svgArray = Array.from(svgElements);
    let bestIndex = 0;
    let bestScore = -Infinity;

    svgArray.forEach((svg, index) => {
      const rect = svg.getBoundingClientRect?.();
      const fallbackWidth = parseFloat(svg.getAttribute('width') || '0') || 0;
      const fallbackHeight = parseFloat(svg.getAttribute('height') || '0') || 0;
      const width = rect?.width || fallbackWidth;
      const height = rect?.height || fallbackHeight;
      let score = Math.max(width, 0) * Math.max(height, 0);

      if (!Number.isFinite(score) || score === 0) {
        const viewBoxAttr = svg.getAttribute('viewBox');
        if (viewBoxAttr) {
          const parts = viewBoxAttr.split(/[ ,]+/).map(Number);
          if (parts.length === 4) {
            const vbScore = Math.max(parts[2], 0) * Math.max(parts[3], 0);
            score = Math.max(score, vbScore);
          }
        }
      }

      if (svg.classList?.contains('recharts-surface')) {
        score *= 1000;
      } else if (svg.closest?.('[data-chart-export="true"]')) {
        score *= 100;
      }

      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    });

    return bestIndex;
  }

  async exportChartSvgAsPdf(
    elementId: string,
    options: {
      filename: string;
      title: string;
      subtitle?: string;
      orientation: 'portrait' | 'landscape';
      backgroundColor?: string;
      appendHtml?: string;
    }
  ): Promise<boolean> {
    const element = document.getElementById(elementId);
    if (!element) {
      console.warn(`❌ Chart export failed: element "${elementId}" not found`);
      return false;
    }

    // Ensure layout has stabilized before reading SVG contents
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );

    let svgElements = element.querySelectorAll('svg') as NodeListOf<SVGSVGElement>;
    if (svgElements.length === 0) {
      // Wait briefly and retry to allow charts to finish rendering
      for (let i = 0; i < 5; i++) {
        await new Promise((resolve) => setTimeout(resolve, 200));
        svgElements = element.querySelectorAll('svg') as NodeListOf<SVGSVGElement>;
        if (svgElements.length > 0) break;
      }
    }

    if (svgElements.length === 0) {
      console.warn(`❌ Chart export failed: no SVG content found within "${elementId}"`);
      return false;
    }

    const primarySvgIndex = this.findPrimarySvgIndex(svgElements);
    if (primarySvgIndex === -1) {
      console.warn(`❌ Chart export failed: unable to resolve a primary SVG within "${elementId}"`);
      return false;
    }

    const snapshot = element.cloneNode(true) as HTMLElement;
    const tempWrapper = document.createElement('div');
    tempWrapper.style.position = 'fixed';
    tempWrapper.style.pointerEvents = 'none';
    tempWrapper.style.opacity = '0';
    tempWrapper.style.left = '-10000px';
    tempWrapper.style.top = '-10000px';
    tempWrapper.appendChild(snapshot);
    document.body.appendChild(tempWrapper);

    const snapshotSvgElements = snapshot.querySelectorAll('svg') as NodeListOf<SVGSVGElement>;
    const svgElement =
      snapshotSvgElements[primarySvgIndex] || snapshotSvgElements[0] || null;
    if (!svgElement) {
      tempWrapper.remove();
      console.warn(`❌ Snapshot missing SVG for "${elementId}"`);
      return false;
    }

    const rect = element.getBoundingClientRect();
    const background = options.backgroundColor || '#ffffff';

    const viewBoxAttr = svgElement.getAttribute('viewBox');
    const widthAttr = svgElement.getAttribute('width');
    const heightAttr = svgElement.getAttribute('height');

    const parseDimension = (value?: string | null) => {
      if (!value) return NaN;
      const parsed = parseFloat(value);
      return Number.isFinite(parsed) ? parsed : NaN;
    };

    let svgWidth = parseDimension(widthAttr);
    let svgHeight = parseDimension(heightAttr);

    if ((!Number.isFinite(svgWidth) || !Number.isFinite(svgHeight)) && viewBoxAttr) {
      const parts = viewBoxAttr.split(/[ ,]+/).map(Number);
      if (parts.length === 4) {
        if (!Number.isFinite(svgWidth)) svgWidth = parts[2];
        if (!Number.isFinite(svgHeight)) svgHeight = parts[3];
      }
    }

    const rectWidth = rect.width || svgElement.clientWidth || svgElement.scrollWidth;
    const rectHeight = rect.height || svgElement.clientHeight || svgElement.scrollHeight;

    if (!Number.isFinite(svgWidth) || svgWidth <= 0) {
      svgWidth = rectWidth > 0 ? rectWidth : 800;
    }
    if (!Number.isFinite(svgHeight) || svgHeight <= 0) {
      svgHeight = rectHeight > 0 ? rectHeight : 600;
    }

    let svgMarkup: string | null = null;
    try {
      const dataUri = await svgAsDataUri(svgElement, {
        backgroundColor: background,
        keepOutsideViewport: true,
        encoderType: 'image/svg+xml',
      } as any);
      if (typeof dataUri === 'string' && dataUri.startsWith('data:image/svg+xml')) {
        svgMarkup = this.decodeSvgDataUrl(dataUri);
      }
    } catch (error) {
      console.warn(`⚠️ save-svg-as-png failed for "${elementId}", falling back to manual serialization`, error);
    }

    if (!svgMarkup) {
      const serializedSvgDataUrl = this.buildSvgDataUrlFromElement(
        element as HTMLElement,
        svgElements,
        options.backgroundColor
      );
      if (!serializedSvgDataUrl) {
        console.warn(`❌ Chart export failed: unable to serialize SVG for "${elementId}"`);
        return false;
      }
      try {
        svgMarkup = this.decodeSvgDataUrl(serializedSvgDataUrl);
      } catch (error) {
        console.error(`❌ Failed to decode serialized SVG for "${elementId}"`, error);
        return false;
      }
    }

    if (tempWrapper.parentNode) {
      tempWrapper.parentNode.removeChild(tempWrapper);
    }

    if (!svgMarkup || svgMarkup.trim().length === 0) {
      console.warn(`❌ Chart export failed: serialized SVG was empty for "${elementId}"`);
      return false;
    }

    const rawSvgMarkup = svgMarkup.trim();

    const html = this.buildChartPdfHtml({
      svgMarkup: svgMarkup.trim(),
      width: svgWidth,
      height: svgHeight,
      background,
      title: options.title,
      subtitle: options.subtitle,
      orientation: options.orientation,
      appendHtml: options.appendHtml,
    });

    try {
      const serverSuccess = await this.requestServerPdf(html, options.filename);
      if (serverSuccess) {
        return true;
      }
    } catch (error) {
      console.error(`❌ Server-side chart export failed for "${elementId}":`, error);
    }

    console.warn(`⚠️ Falling back to client-side chart export for "${elementId}"`);

    const fallbackSuccess = await this.renderChartPdfClientFallback({
      rawSvgMarkup,
      sanitizedSvgMarkup: this.sanitizeSvgForCanvg(rawSvgMarkup),
      background,
      width: svgWidth,
      height: svgHeight,
      orientation: options.orientation,
      filename: options.filename,
      title: options.title,
      subtitle: options.subtitle,
    });

    return fallbackSuccess;
  }

  private buildChartPdfHtml(params: {
    svgMarkup: string;
    width: number;
    height: number;
    background: string;
    title: string;
    subtitle?: string;
    orientation: 'portrait' | 'landscape';
    appendHtml?: string;
  }): string {
    const sanitizedSvgMarkup = this.cleanExportSvgMarkup(params.svgMarkup) || params.svgMarkup;
    const safeTitle = this.sanitizeText(params.title || 'Chart');
    const safeSubtitle = params.subtitle ? this.sanitizeText(params.subtitle) : '';
    const orientationCss = params.orientation === 'landscape' ? 'landscape' : 'portrait';
    const naturalWidth = Math.max(320, Math.round(params.width));
    const displayWidth = Math.min(1250, Math.max(640, naturalWidth));

    return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <style>
      @page {
        size: A4 ${orientationCss};
        margin: 18mm;
      }
      body {
        margin: 0;
        padding: 24px;
        background: ${params.background};
        color: #111827;
        font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
        display: flex;
        flex-direction: column;
        align-items: stretch;
        justify-content: flex-start;
        gap: 16px;
      }
      .title {
        font-size: 20px;
        font-weight: 600;
        margin: 0;
        text-align: center;
      }
      .subtitle {
        font-size: 12px;
        font-weight: 400;
        margin: 0;
        color: #6b7280;
        text-align: center;
      }
      .chart-wrapper {
        width: ${displayWidth}px;
        max-width: calc(100% - 60px);
        display: flex;
        margin: 0 auto 12px;
        justify-content: center;
        padding: 8px 12px;
      }
      .chart-wrapper svg {
        width: 100% !important;
        height: auto !important;
        overflow: visible;
        max-width: 100%;
      }
      .append-section {
        width: ${displayWidth}px;
        max-width: calc(100% - 60px);
        margin: 0 auto;
        display: flex;
        justify-content: center;
      }
      .append-section > * {
        width: 100%;
      }
      .exec-card {
        background: #ffffff;
        border: 1px solid #e5e7eb;
        border-radius: 14px;
        padding: 16px 20px;
        box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08);
        font-family: inherit;
        max-width: 900px;
        margin: 0 auto;
        max-height: 320px;
        overflow: hidden;
      }
      .exec-card h4 {
        margin: 0 0 12px;
        font-size: 15px;
        font-weight: 600;
        color: #0f172a;
      }
      .exec-card__grid {
        display: flex;
        flex-wrap: wrap;
        gap: 16px;
      }
      .exec-card__item {
        flex: 1 1 180px;
        font-size: 12px;
        color: #475569;
      }
      .exec-card__label {
        font-weight: 600;
        color: #0f172a;
        margin-bottom: 4px;
        letter-spacing: 0.4px;
      }
      .exec-card__value {
        font-size: 14px;
        font-weight: 600;
        margin-bottom: 2px;
      }
      .exec-card__detail {
        font-size: 11px;
        color: #94a3b8;
      }
      .exec-card__value--positive { color: #16a34a; }
      .exec-card__value--negative { color: #dc2626; }
    </style>
  </head>
  <body>
    <h1 class="title">${safeTitle}</h1>
    ${safeSubtitle ? `<p class="subtitle">${safeSubtitle}</p>` : ''}
    <div class="chart-wrapper">
      ${sanitizedSvgMarkup}
    </div>
    ${params.appendHtml ? `<div class="append-section">${params.appendHtml}</div>` : ''}
  </body>
</html>`;
  }

  private async renderChartPdfClientFallback(params: {
    rawSvgMarkup: string;
    sanitizedSvgMarkup?: string | null;
    background: string;
    width: number;
    height: number;
    orientation: 'portrait' | 'landscape';
    filename: string;
    title: string;
    subtitle?: string;
  }): Promise<boolean> {
    let pngDataUri: string | null = null;
    const tempContainer = document.createElement('div');
    tempContainer.style.position = 'fixed';
    tempContainer.style.pointerEvents = 'none';
    tempContainer.style.opacity = '0';
    tempContainer.style.left = '-10000px';
    tempContainer.style.top = '-10000px';
    
    const parser = new DOMParser();
    const doc = parser.parseFromString(params.rawSvgMarkup, 'image/svg+xml');
    const svgElement = doc.documentElement;
    
    if (!svgElement || svgElement.nodeName.toLowerCase() !== 'svg' || svgElement.querySelector('parsererror')) {
      throw new Error('Invalid SVG markup: root element is not an SVG or contains errors');
    }
    
    tempContainer.appendChild(svgElement);
    document.body.appendChild(tempContainer);

    try {
      const tempSvg = tempContainer.querySelector('svg');
      if (!tempSvg) {
        throw new Error('Temp SVG element not found for fallback export');
      }
      pngDataUri = await svgAsPngUri(tempSvg, {
        backgroundColor: params.background,
        scale: 3,
      } as any);
    } catch (error) {
      console.error('❌ svgAsPngUri fallback failed, attempting canvg backup:', error);
    } finally {
      if (tempContainer.parentNode) {
        tempContainer.parentNode.removeChild(tempContainer);
      }
    }

    if (!pngDataUri) {
      const fallbackMarkup =
        (params.sanitizedSvgMarkup && params.sanitizedSvgMarkup.trim().length > 0
          ? params.sanitizedSvgMarkup
          : params.rawSvgMarkup).trim();

      const scale = Math.min(4, Math.max(2, window.devicePixelRatio || 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(params.width * scale);
      canvas.height = Math.round(params.height * scale);

      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) {
        console.warn('❌ Chart export fallback failed: unable to acquire canvas context');
        return false;
      }

      context.fillStyle = params.background;
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.save();
      context.scale(scale, scale);

      try {
        const { Canvg } = await import('canvg');
        const renderer = await Canvg.from(context, fallbackMarkup, {
          ignoreAnimation: true,
          ignoreDimensions: false,
          enableRedraw: false,
        });
        await renderer.render();
      } catch (error) {
        console.error('❌ Failed to render SVG with canvg fallback:', error);
        return false;
      } finally {
        context.restore();
      }

      pngDataUri = canvas.toDataURL('image/png', 1.0);
    }

    if (!pngDataUri || pngDataUri.length === 0) {
      console.warn('❌ Chart export fallback produced empty image');
      return false;
    }

    try {
      await this.saveImageAsPdf(pngDataUri, {
        filename: params.filename,
        orientation: params.orientation,
        title: params.title,
        subtitle: params.subtitle,
      });
      return true;
    } catch (error) {
      console.error('❌ Failed to generate PDF via client fallback:', error);
      return false;
    }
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
            <p style="font-size: 12px; color: #6b7280; margin: 4px 0 0 0;">${this.sanitizeText(
              describeSchedulePerformance(
                Number(earnedValueMetrics?.spi ?? 1),
                earnedValueMetrics?.schedulePerformanceState,
              ),
            )}</p>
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
  async captureChartAsImage(
    elementId: string,
    options?: {
    backgroundColor?: string;
    scale?: number;
    executiveQuality?: boolean;
      method?: 'dom-to-image' | 'html2canvas';
    }
  ): Promise<string | null> {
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
      
      // If preferred, capture via html2canvas for better fidelity on complex layouts
      if (options?.method === 'html2canvas') {
        try {
          return await this.captureWithHtml2Canvas(element, {
            backgroundColor: options?.backgroundColor,
            scale: options?.scale ?? (isExecutiveQuality ? 3 : 2),
          });
        } catch (html2CanvasError) {
          console.warn(`⚠️ html2canvas capture failed for ${elementId}, falling back to dom-to-image`, html2CanvasError);
        }
      }
      
      // Check for SVG content (Recharts) and apply optimizations
      let svgElements = element.querySelectorAll('svg') as NodeListOf<SVGSVGElement>;
      // If no svg yet, wait a bit and recheck (up to ~1s)
      if (svgElements.length === 0) {
        for (let i = 0; i < 5; i++) {
          await new Promise(r => setTimeout(r, 200));
          svgElements = element.querySelectorAll('svg') as NodeListOf<SVGSVGElement>;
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

        // Attempt to serialize SVG content for vector-quality exports
        const svgDataUrl = this.buildSvgDataUrlFromElement(
          element,
          svgElements,
          options?.backgroundColor || '#ffffff'
        );

        if (svgDataUrl) {
          console.log(`✅ Successfully serialized ${elementId} to SVG data URL`);
          return svgDataUrl;
        }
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

  private async captureWithHtml2Canvas(
    element: HTMLElement,
    options?: { backgroundColor?: string; scale?: number }
  ): Promise<string> {
    const { default: html2canvas } = await import('html2canvas');
    const scale = Math.max(options?.scale ?? 2, 1);
    const width = element.scrollWidth || element.offsetWidth;
    const height = element.scrollHeight || element.offsetHeight;

    const canvas = await html2canvas(element, {
      backgroundColor: options?.backgroundColor ?? '#ffffff',
      scale,
      useCORS: true,
      allowTaint: true,
      scrollX: 0,
      scrollY: 0,
      windowWidth: width,
      windowHeight: height,
      width,
      height,
    });

    return canvas.toDataURL('image/png', 0.98);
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
      const oldestEntry = this.chartCache.keys().next();
      if (!oldestEntry.done && oldestEntry.value) {
        this.chartCache.delete(oldestEntry.value);
      }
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
    preferRaster?: boolean;
    method?: 'dom-to-image' | 'html2canvas';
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
      let result = await this.captureChartAsImage(elementId, options);
      
      if (result && (options?.preferRaster || options?.executiveQuality) && this.isSvgDataUrl(result)) {
        try {
          const converted = await this.convertSvgDataUrlToPng(result, {
            scale: Math.max(options?.scale ?? 3, 2),
            backgroundColor: options?.backgroundColor ?? '#ffffff'
          });
          if (converted) {
            result = converted;
          }
        } catch (conversionError) {
          console.warn(`⚠️ SVG conversion failed for ${elementId}, using original SVG`, conversionError);
        }
      }
      
      if (result && options?.useCache !== false) {
        const qualityTag = this.isSvgDataUrl(result) ? 'svg' : 'raster';
        this.setCachedChart(cacheKey, result, qualityTag);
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
      const isCritical = getTaskStatus(task, new Date()) === 'at-risk';
      const barClass = isCritical ? 'critical' : '';

      return `
        <div class="task-row">
          <div class="task-name">${this.sanitizeText(task.name || 'Unnamed Activity')}</div>
          <div class="task-dates">${this.sanitizeText(startDate.toLocaleDateString())} - ${this.sanitizeText(endDate.toLocaleDateString())}</div>
          <div style="flex: 1; position: relative; height: 24px;">
            <div class="task-bar ${barClass}" style="width: ${widthPercent}%; left: ${leftPercent}%; position: absolute;"></div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="gantt-container">
        <div class="timeline-header">${safeProjectName} Timeline: ${this.sanitizeText(new Date(projectStartTs).toLocaleDateString())} - ${this.sanitizeText(new Date(projectEndTs).toLocaleDateString())}</div>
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
            <th>Activity Name</th>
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
      const status = getTaskStatus(task, new Date());
      const statusClass = `status-${status.replace(/\s+/g, '-').toLowerCase()}`;
      const progress = task.progressPercent !== undefined ? `${task.progressPercent}%` : '0%';
      const duration = (task as any).duration ?? 'Auto-calculated';
      const description = task.description ? `${task.description.substring(0, 50)}${task.description.length > 50 ? '…' : ''}` : 'No description';

      return `
        <tr>
          <td>${this.sanitizeText(task.name || 'Unnamed Activity')}</td>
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
            <th>Activity Name</th>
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
      if (!enqueueRes.ok) {
        const errorPayload = typeof enqueueRes.text === 'function'
          ? await enqueueRes.text().catch(() => '')
          : '';
        console.error('❌ Server PDF enqueue failed', {
          status: enqueueRes.status,
          body: errorPayload?.slice(0, 500),
        });
        return false;
      }
      const { jobId } = await enqueueRes.json();
      const ready = await this.pollServerPdfJob(jobId);
      if (!ready) return false;
      const downloadRes = await fetch(`/api/exports/pdf/jobs/${jobId}/download`);
      if (!downloadRes.ok) {
        const downloadBody = typeof downloadRes.text === 'function'
          ? await downloadRes.text().catch(() => '')
          : '';
        console.error('❌ Server PDF download failed', {
          status: downloadRes.status,
          body: downloadBody?.slice(0, 500),
        });
        return false;
      }
      const blob = await downloadRes.blob();
      this.downloadBlob(blob, filename);
      return true;
    } catch (error) {
      console.error('❌ Server PDF export failed:', error);
      return false;
    }
  }

  async requestServerPdfViaExportRoute(params: {
    projectId: number;
    reportType: string;
    charts: string[];
    filename: string;
  }): Promise<boolean> {
    try {
      const response = await fetch('/api/exports/pdf/from-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: params.projectId,
          reportType: params.reportType,
          charts: params.charts,
          filename: params.filename,
        }),
      });

      if (!response.ok) {
        console.warn('❌ Export route returned non-OK status', response.status);
        return false;
      }

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.toLowerCase().includes('application/pdf')) {
        console.warn('⚠️ Export route response was not a PDF', { contentType });
        try {
          const text = await response.text();
          console.warn('⚠️ Export route non-PDF payload', text.substring(0, 2000));
        } catch {
          // ignore secondary parsing errors
        }
        return false;
      }

      const blob = await response.blob();
      if (!blob || blob.size === 0) {
        console.warn('⚠️ Export route returned empty PDF blob');
        return false;
      }

      this.downloadBlob(blob, params.filename);
      return true;
    } catch (error) {
      console.error('❌ Export route PDF generation failed:', error);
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

    let workingImageData = imageData;
    if (this.isSvgDataUrl(imageData)) {
      let converted: string | null = null;
      try {
        converted = await this.convertSvgDataUrlToPng(imageData, { scale: 4, backgroundColor: '#ffffff' });
      } catch (conversionError) {
        console.warn('⚠️ High-resolution SVG conversion failed, retrying with reduced scale:', conversionError);
        try {
          converted = await this.convertSvgDataUrlToPng(imageData, { scale: 2, backgroundColor: '#ffffff' });
        } catch (secondaryError) {
          console.error('❌ SVG conversion failed for PDF export:', secondaryError);
          throw secondaryError;
        }
      }
      if (!converted) {
        throw new Error('SVG to PNG conversion returned empty result');
      }
      workingImageData = converted;
    }

    const image = await this.loadImageElement(workingImageData);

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

    pdf.addImage(workingImageData, 'PNG', x, y, drawWidth, drawHeight, undefined, 'SLOW');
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
    const { project, tasks = [], earnedValueMetrics, currentApprovedBudget } = data;

    const rows: string[] = [];
    const now = new Date();
    const formatDate = (value?: string | Date | null) => {
      if (!value) return 'Not set';
      const date = value instanceof Date ? value : new Date(value);
      return Number.isNaN(date.getTime()) ? 'Not set' : date.toLocaleDateString('en-US');
    };
    const parseNumber = (input: unknown): number => this.parseMoney(input);

    // Use CO-adjusted budget if provided, otherwise fall back to project.totalBudget
    const totalBudget = currentApprovedBudget ?? parseNumber(project.totalBudget);
    const totalActual = this.sumMoney(tasks.map((task) => task.actualCost));
    const totalEstimated = this.sumMoney(tasks.map((task) => task.estimatedCost));
    const earnedValue = earnedValueMetrics?.earnedValue ?? totalActual;
    const plannedValue = earnedValueMetrics?.plannedValue ?? totalEstimated;
    const computedSpiResult = computeSchedulePerformanceIndex(earnedValue, plannedValue);
    const computedSpi = computedSpiResult.index;
    const computedCpi = computeCostPerformanceIndex(earnedValue, totalActual).index;
    const spi = earnedValueMetrics?.spi ?? computedSpi;
    const spiState = earnedValueMetrics?.schedulePerformanceState ?? computedSpiResult.state;
    const spiLabel = describeSchedulePerformance(spi, spiState);
    const cpi = earnedValueMetrics?.cpi ?? computedCpi;
    const scheduleVariance = earnedValue - plannedValue;
    const costVariance = earnedValue - totalActual;

    const tasksWithStatus = tasks.map((task) => ({ task, dynamicStatus: getTaskStatus(task, now) }));
    const totalTasks = tasksWithStatus.length;
    const completedTasks = tasksWithStatus.filter(({ dynamicStatus }) => dynamicStatus === 'complete').length;
    const atRiskTasks = tasksWithStatus.filter(({ dynamicStatus }) => dynamicStatus === 'at-risk').length;
    const progressPercent = totalTasks
      ? Math.round(tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / totalTasks)
      : 0;

    rows.push(`Project Report - ${project.name}`);
    rows.push(`Generated: ${now.toLocaleString()}`);
    rows.push('');

    rows.push('Executive Summary');
    rows.push('Metric,Value');
    rows.push(`Schedule Performance Index (SPI),${spiLabel}`);
    rows.push(`Cost Performance Index (CPI),${cpi.toFixed(2)}`);
    rows.push(`Overall Progress,${progressPercent}%`);
    rows.push(`Completed Activities,${completedTasks}`);
    rows.push(`At-Risk Activities,${atRiskTasks}`);
    rows.push('');

    rows.push('Financial Snapshot');
    rows.push('Metric,Value');
    rows.push(`Budget at Completion,"${totalBudget.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}"`);
    rows.push(`Actual Spend to Date,"${totalActual.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}"`);
    rows.push(`Earned Value,"${earnedValue.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}"`);
    rows.push(`Planned Value,"${plannedValue.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}"`);
    rows.push(`Schedule Variance,"${scheduleVariance.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}"`);
    rows.push(`Cost Variance,"${costVariance.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}"`);
    rows.push(`Budget Utilisation,${totalBudget > 0 ? `${Math.round((totalActual / totalBudget) * 100)}%` : '0%'}`);
    rows.push('');

    rows.push('Activity Summary');
    rows.push('Total Activities,Completed,Active,At Risk,Scheduled');
    rows.push(
      `${totalTasks},${completedTasks},${tasksWithStatus.filter(({ dynamicStatus }) => dynamicStatus === 'active').length},${atRiskTasks},${tasksWithStatus.filter(({ dynamicStatus }) => dynamicStatus === 'scheduled').length}`
    );
    rows.push('');

    const msPerDay = 1000 * 60 * 60 * 24;
    const upcomingMilestones = tasksWithStatus
      .map(({ task, dynamicStatus }) => {
        const endDate = task.endDate ? new Date(task.endDate) : undefined;
        const daysRemaining = endDate ? Math.round((endDate.getTime() - now.getTime()) / msPerDay) : null;
        return { task, dynamicStatus, daysRemaining };
      })
      .filter(({ dynamicStatus }) => dynamicStatus !== 'complete')
      .sort((a, b) => {
        const aTime = a.task.endDate ? new Date(a.task.endDate).getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.task.endDate ? new Date(b.task.endDate).getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      })
      .slice(0, 10);

    rows.push('Upcoming Milestones');
    rows.push('Activity,Status,Start Date,Finish Date,Days Remaining,Progress %');
    if (upcomingMilestones.length === 0) {
      rows.push('No upcoming milestones,,,,');
    } else {
      upcomingMilestones.forEach(({ task, dynamicStatus, daysRemaining }) => {
        rows.push(
          `${task.name.replace(/\n/g, ' ')},${dynamicStatus},${formatDate(task.startDate)},${formatDate(task.endDate)},${
            typeof daysRemaining === 'number' ? daysRemaining : ''
          },${task.progressPercent ?? 0}`
        );
      });
    }
    rows.push('');

    const criticalTasks = tasksWithStatus
      .map(({ task, dynamicStatus }) => {
        const endDate = task.endDate ? new Date(task.endDate) : undefined;
        const daysRemaining = endDate ? Math.round((endDate.getTime() - now.getTime()) / msPerDay) : null;
        const costVar = parseNumber(task.actualCost) - parseNumber(task.estimatedCost);
        return { task, dynamicStatus, daysRemaining, costVar };
      })
      .filter(({ dynamicStatus }) => dynamicStatus === 'at-risk')
      .sort((a, b) => {
        const aTime = a.task.endDate ? new Date(a.task.endDate).getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.task.endDate ? new Date(b.task.endDate).getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      })
      .slice(0, 10);

    rows.push('Critical Activity Watchlist');
    rows.push('Activity,Phase,Status,Target Finish,Days Remaining,Progress %,Estimated Cost,Actual Cost,Cost Variance');
    if (criticalTasks.length === 0) {
      rows.push('No critical activities,,,,,,,,');
    } else {
      criticalTasks.forEach(({ task, dynamicStatus, daysRemaining, costVar }) => {
        rows.push(
          `${task.name.replace(/\n/g, ' ')},${task.phase ?? ''},${dynamicStatus},${formatDate(task.endDate)},${
            typeof daysRemaining === 'number' ? daysRemaining : ''
          },${task.progressPercent ?? 0},${parseNumber(task.estimatedCost)},${parseNumber(task.actualCost)},${costVar}`
        );
      });
    }
    rows.push('');

    rows.push('Detailed Activity Ledger');
    rows.push('Activity,Phase,Status,Start Date,End Date,Duration (days),Progress %,Estimated Cost,Actual Cost,Cost Variance,Notes');
    tasksWithStatus.forEach(({ task, dynamicStatus }) => {
      const start = task.startDate ? new Date(task.startDate) : undefined;
      const end = task.endDate ? new Date(task.endDate) : undefined;
      const duration = start && end ? Math.round((end.getTime() - start.getTime()) / msPerDay) : '';
      const variance = parseNumber(task.actualCost) - parseNumber(task.estimatedCost);
      rows.push(
        `${task.name.replace(/\n/g, ' ')},${task.phase ?? ''},${dynamicStatus},${formatDate(task.startDate)},${formatDate(task.endDate)},${duration},${task.progressPercent ?? 0},${parseNumber(task.estimatedCost)},${parseNumber(task.actualCost)},${variance},${
          task.description ? '"' + task.description.replace(/"/g, '""') + '"' : ''
        }`
      );
    });

    return rows.join('\n');
  }
  
  // Generate comprehensive JSON report
  async generateJSON(data: ReportData): Promise<string> {
    const { project, tasks, earnedValueMetrics, reportDate, reportType, currentApprovedBudget } = data;
    const totalBudgetValue =
      typeof currentApprovedBudget === 'number'
        ? currentApprovedBudget
        : this.parseMoney(project.totalBudget);
    
    const report = {
      metadata: {
        generatedAt: new Date().toISOString(),
        reportDate,
        reportType,
        projectId: project.id,
        projectName: project.name
      },
      executive: {
        budget: totalBudgetValue,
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
        status: getTaskStatus(task, new Date()),
        progress: task.progressPercent,
        startDate: task.startDate,
        endDate: task.endDate,
        estimatedCost: this.parseMoney(task.estimatedCost),
        actualCost: this.parseMoney(task.actualCost),
        budgetVariance: {
          amount: this.parseMoney(task.actualCost) - this.parseMoney(task.estimatedCost),
          percentage:
            parseMoneyToCents(task.estimatedCost) > 0
              ? ((parseMoneyToCents(task.actualCost) - parseMoneyToCents(task.estimatedCost)) / parseMoneyToCents(task.estimatedCost)) * 100
              : 0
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
  
  // Generate comprehensive PDF-ready HTML content with Nivel branding
  async generatePDFContent(data: ReportData): Promise<string> {
    const { project, tasks = [], earnedValueMetrics, reportType, currentApprovedBudget } = data;

    const currencyFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
    const percentFormatter = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 0 });
    const formatCurrency = (value: number) => currencyFormatter.format(value || 0);
    const formatPercent = (value: number) => percentFormatter.format(value || 0);
    const parseNumber = (input: unknown): number => this.parseMoney(input);

    const now = new Date(data.reportDate || new Date().toISOString());
    const generatedDate = now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    const generatedTime = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });

    const tasksWithStatus = tasks.map((task) => ({ task, dynamicStatus: getTaskStatus(task, now) }));
    const totalTasks = tasksWithStatus.length;
    const completedTasks = tasksWithStatus.filter(({ dynamicStatus }) => dynamicStatus === 'complete').length;
    const atRiskTasks = tasksWithStatus.filter(({ dynamicStatus }) => dynamicStatus === 'at-risk').length;
    const overallProgress = totalTasks
      ? tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / totalTasks / 100
      : 0;

    // Use CO-adjusted budget if provided, otherwise fall back to project.totalBudget
    const totalBudget = currentApprovedBudget ?? parseNumber(project.totalBudget);
    const totalActual = this.sumMoney(tasks.map((task) => task.actualCost));
    const totalEstimated = this.sumMoney(tasks.map((task) => task.estimatedCost));
    const budgetUtilization = totalBudget > 0 ? totalActual / totalBudget : 0;
    const budgetVariance = totalEstimated > 0 ? (totalActual - totalEstimated) / totalEstimated : 0;
    const progressPercent = Math.round(overallProgress * 100);
    const deliveredTasksPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const earnedValue = earnedValueMetrics?.earnedValue ?? totalActual;
    const plannedValue = earnedValueMetrics?.plannedValue ?? totalEstimated;
    const scheduleVariance = earnedValue - plannedValue;
    const computedSpiResult = computeSchedulePerformanceIndex(earnedValue, plannedValue);
    const computedSpi = computedSpiResult.index;
    const computedCpi = computeCostPerformanceIndex(earnedValue, totalActual).index;
    const spi = earnedValueMetrics?.spi ?? computedSpi;
    const spiState = earnedValueMetrics?.schedulePerformanceState ?? computedSpiResult.state;
    const spiLabel = describeSchedulePerformance(spi, spiState);
    const spiExplanation = explainSchedulePerformance(spi, spiState);
    const cpi = earnedValueMetrics?.cpi ?? computedCpi;

    const scheduleInsight = spi >= 1
      ? 'Schedule tracking within tolerance. Maintain the current cadence and dependency reviews.'
      : 'Schedule compression required. Reconfirm critical path owners and fast-track decisions this week.';
    const costInsight = cpi >= 1
      ? 'Costs remain on plan. Continue monitoring procurement lead times and change requests.'
      : 'Costs trending high. Tighten scope approvals and align forecast-to-complete with finance.';
    const momentumInsight = overallProgress >= 0.6
      ? 'Overall momentum is healthy. Protect critical resources and sustain cross-team visibility.'
      : 'Delivery momentum is light. Re-sequence tasks and allocate coverage to unblock downstream work.';

    const scheduleStatus =
      spi >= 1.05 ? 'Ahead of Plan' :
      spi >= 0.98 ? 'On Track' :
      spi >= 0.90 ? 'Needs Attention' : 'Critical';

    const costStatus =
      cpi >= 1.05 ? 'Under Budget' :
      cpi >= 0.98 ? 'On Budget' :
      cpi >= 0.90 ? 'Overrun Risk' : 'Critical Overrun';

    const progressStatus =
      progressPercent >= 100 ? 'Complete' :
      progressPercent >= 75 ? 'Healthy' :
      progressPercent >= 50 ? 'Moderate' : 'Lagging';

    let riskLevel: 'Low' | 'Moderate' | 'High' | 'Critical' = 'Moderate';
    if (spi < 0.9 || cpi < 0.9 || atRiskTasks / Math.max(totalTasks, 1) > 0.3) {
      riskLevel = 'High';
    }
    if (spi < 0.85 || cpi < 0.85) {
      riskLevel = 'Critical';
    }
    if (spi >= 1 && cpi >= 1 && atRiskTasks === 0) {
      riskLevel = 'Low';
    }

    const riskNarrative =
      riskLevel === 'Low'
        ? 'Delivery risk is low. Continue regular governance cadence and maintain momentum.'
        : riskLevel === 'Moderate'
          ? 'Risk posture is manageable. Keep an eye on emerging schedule or cost pressures.'
          : riskLevel === 'High'
            ? 'Escalated attention required. Align stakeholders on recovery plan within the week.'
            : 'Critical delivery risk. Immediate executive intervention recommended to stabilise the plan.';

    const today = new Date();
    const parseDateValue = (value?: string | Date | null) => {
      if (!value) return null;
      const date = value instanceof Date ? value : new Date(value);
      return Number.isNaN(date.getTime()) ? null : date;
    };

    const formatDate = (value?: string | Date | null) => {
      const date = parseDateValue(value);
      if (!date) return 'Not set';
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const msPerDay = 1000 * 60 * 60 * 24;

    const atRiskTaskEntries = tasksWithStatus
      .map(({ task, dynamicStatus }) => {
        const risk = this.calculateTaskRisk(task);
        const endDate = parseDateValue(task.endDate || task.startDate || project.endDate);
        const daysRemaining = endDate ? Math.round((endDate.getTime() - today.getTime()) / msPerDay) : null;
        return { task, dynamicStatus, risk, endDate, daysRemaining };
      })
      .filter(({ dynamicStatus, risk }) => dynamicStatus === 'at-risk' || risk === 'critical' || risk === 'high')
      .sort((a, b) => {
        const aTime = a.endDate ? a.endDate.getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.endDate ? b.endDate.getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      })
      .slice(0, 8);

    const upcomingMilestones = tasksWithStatus
      .map(({ task, dynamicStatus }) => {
        const endDate = parseDateValue(task.endDate || task.startDate || project.endDate);
        const daysRemaining = endDate ? Math.round((endDate.getTime() - today.getTime()) / msPerDay) : null;
        return { task, dynamicStatus, endDate, daysRemaining };
      })
      .filter(({ dynamicStatus }) => dynamicStatus !== 'complete')
      .sort((a, b) => {
        const aTime = a.endDate ? a.endDate.getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.endDate ? b.endDate.getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      })
      .slice(0, 8);

    const actionItems = [
      { label: 'Schedule', detail: scheduleInsight },
      { label: 'Cost', detail: costInsight },
      { label: 'Momentum', detail: momentumInsight },
      { label: 'Risk', detail: riskNarrative },
    ];

    const financeRows = [
      { label: 'Budget at Completion', value: formatCurrency(totalBudget) },
      { label: 'Actual Spend to Date', value: formatCurrency(totalActual) },
      { label: 'Earned Value', value: formatCurrency(earnedValue) },
      { label: 'Planned Value', value: formatCurrency(plannedValue) },
      { label: 'Schedule Variance', value: `${formatCurrency(scheduleVariance)} (${formatPercent(spi - 1)})` },
      { label: 'Cost Variance', value: `${formatCurrency(earnedValue - totalActual)} (${formatPercent(cpi - 1)})` },
      { label: 'Budget Utilisation', value: formatPercent(budgetUtilization) },
      { label: 'Estimated vs Planned Spend', value: `${formatCurrency(totalActual - totalEstimated)} (${formatPercent(budgetVariance)})` },
    ];

    const css = `
      :root {
        --bg: #f1f5f9;
        --surface: #ffffff;
        --border: #e2e8f0;
        --muted: #64748b;
        --strong: #0f172a;
        --brand: #2563eb;
      }
      @page { size: A4; margin: 28px 32px; }
      body { margin: 0; font-family: 'Inter', sans-serif; background: var(--bg); color: var(--strong); }
      .shell { max-width: 760px; margin: 0 auto; background: var(--surface); border-radius: 20px; box-shadow: 0 40px 80px -60px rgba(15,23,42,0.4); overflow: hidden; }
      .inner { padding: 42px 48px; }
      .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 32px; }
      .badge { padding: 7px 15px; border-radius: 999px; background: #1d4ed8; color: #fff; text-transform: uppercase; font-size: 11px; letter-spacing: 0.08em; font-weight: 600; }
      .title { font-size: 30px; font-weight: 700; margin: 18px 0 6px; }
      .subtitle { font-size: 14px; color: var(--muted); }
      .meta { text-align: right; font-size: 11px; color: var(--muted); }
      .section { margin-bottom: 32px; }
      .section h2 { font-size: 18px; font-weight: 600; margin-bottom: 12px; color: #111827; }
      .section p { font-size: 13px; line-height: 1.6; color: var(--muted); margin: 6px 0; }
      .kpi-grid { display: grid; grid-template-columns: 1fr; gap: 16px; margin-top: 18px; }
      .kpi-card { border-radius: 16px; border: 1px solid var(--border); padding: 18px; background: #eff6ff; box-shadow: 0 16px 38px -28px rgba(15,23,42,0.25); }
      .kpi-card:nth-child(2) { background: #ecfdf5; }
      .kpi-card:nth-child(3) { background: #f5f3ff; }
      .kpi-card:nth-child(4) { background: #fff7ed; }
      .kpi-label { font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); margin-bottom: 6px; }
      .kpi-value { font-size: 24px; font-weight: 700; margin-bottom: 4px; color: #0f172a; }
      .kpi-meta { font-size: 12px; color: var(--muted); }
      .two-column { display: flex; flex-direction: column; gap: 24px; }
      .card { border-radius: 16px; border: 1px solid var(--border); background: #f8fafc; padding: 20px 22px; }
      .card h3 { margin: 0 0 12px; font-size: 15px; color: #0f172a; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; border-radius: 14px; overflow: hidden; }
      thead { background: rgba(15,23,42,0.05); }
      th { text-align: left; padding: 10px 12px; color: var(--muted); font-weight: 600; }
      td { padding: 10px 12px; border-bottom: 1px solid rgba(148,163,184,0.25); color: #1f2937; }
      tbody tr:nth-child(even) { background: rgba(249,250,251,0.6); }
      .status-pill { display: inline-flex; align-items: center; padding: 3px 8px; border-radius: 999px; font-size: 10px; text-transform: uppercase; letter-spacing: .04em; font-weight: 600; }
      .pill-complete { background: rgba(16,185,129,0.18); color: #047857; }
      .pill-active { background: rgba(37,99,235,0.18); color: #1d4ed8; }
      .pill-risk { background: rgba(249,115,22,0.18); color: #c2410c; }
      .pill-upcoming { background: rgba(148,163,184,0.16); color: #475569; }
      .steps { list-style: decimal; padding-left: 18px; margin: 0; }
      .steps li { margin-bottom: 10px; font-size: 12.5px; color: #1f2937; }
      .footer { text-align: center; font-size: 10px; color: var(--muted); margin-top: 28px; }
    `;

    const statusClass = (status?: string) => {
      switch (status) {
        case 'complete':
          return 'status-pill pill-complete';
        case 'active':
          return 'status-pill pill-active';
        case 'at-risk':
          return 'status-pill pill-risk';
        default:
          return 'status-pill pill-upcoming';
      }
    };

    const atRiskRows = atRiskTaskEntries.length > 0
      ? atRiskTaskEntries.map(({ task, dynamicStatus, risk, daysRemaining }) => {
      const variance = parseNumber(task.actualCost) - parseNumber(task.estimatedCost);
          const daysLabel = typeof daysRemaining === 'number'
            ? `${daysRemaining >= 0 ? `${daysRemaining} days remaining` : `${Math.abs(daysRemaining)} days overdue`}`
            : 'Date pending';
      return `
        <tr>
          <td>
            <div style="font-weight:600;margin-bottom:2px;">${this.sanitizeText(task.name)}</div>
                <div style="color:#64748b;font-size:11px;">${this.sanitizeText(daysLabel)}</div>
          </td>
          <td><span class="${statusClass(dynamicStatus)}">${this.sanitizeText(dynamicStatus.replace('-', ' '))}</span></td>
          <td>${(task.progressPercent ?? 0).toFixed(0)}%</td>
              <td>${formatDate(task.endDate || task.startDate)}</td>
              <td>${this.sanitizeText(risk.toUpperCase())}</td>
              <td>${formatCurrency(parseNumber(task.actualCost))} (${formatCurrency(variance)})</td>
            </tr>
          `;
        }).join('')
      : `<tr><td colspan="6" style="text-align:center; padding:16px; color:#64748b;">No critical tasks identified in this period.</td></tr>`;

    const upcomingRows = upcomingMilestones.length > 0
      ? upcomingMilestones.map(({ task, dynamicStatus, daysRemaining }) => {
          const daysLabel = typeof daysRemaining === 'number'
            ? `${daysRemaining >= 0 ? `${daysRemaining} days remaining` : `${Math.abs(daysRemaining)} days overdue`}`
            : 'Date pending';
          return `
            <tr>
              <td>
                <div style="font-weight:600;margin-bottom:2px;">${this.sanitizeText(task.name)}</div>
                <div style="color:#64748b;font-size:11px;">${this.sanitizeText(daysLabel)}</div>
          </td>
              <td><span class="${statusClass(dynamicStatus)}">${this.sanitizeText(dynamicStatus.replace('-', ' '))}</span></td>
              <td>${formatDate(task.startDate)}</td>
              <td>${formatDate(task.endDate || task.startDate)}</td>
              <td>${(task.progressPercent ?? 0).toFixed(0)}%</td>
        </tr>
      `;
        }).join('')
      : `<tr><td colspan="5" style="text-align:center; padding:16px; color:#64748b;">No upcoming milestones scheduled.</td></tr>`;

    const financeRowsMarkup = financeRows.map(
      (row) => `
        <tr>
          <td style="width:55%;">${this.sanitizeText(row.label)}</td>
          <td>${this.sanitizeText(row.value)}</td>
        </tr>
      `
    ).join('');

    const actionItemsMarkup = actionItems.map(
      (item) => `<li><strong>${this.sanitizeText(item.label)}:</strong> ${this.sanitizeText(item.detail)}</li>`
    ).join('');

    const sanitizedReportType = reportType.charAt(0).toUpperCase() + reportType.slice(1);
    const projectStartText = formatDate(project.startDate);
    const projectEndText = formatDate(project.endDate);
    const cadenceSummary = `Project is ${progressPercent}% complete with ${completedTasks} of ${totalTasks || 0} tasks delivered (${deliveredTasksPercent}% of scope).`;

    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${this.sanitizeText(project.name)} — Executive Report</title>
  <style>${css}</style>
</head>
<body>
  <div class="shell">
    <div class="inner">
      <div class="header">
        <div>
          <div class="badge">Nivel Executive Report</div>
          <div class="title">${this.sanitizeText(project.name)}</div>
          <div class="subtitle">${this.sanitizeText(sanitizedReportType)} performance report</div>
        </div>
        <div class="meta">
          <div>Generated ${generatedDate}</div>
          <div>${generatedTime}</div>
        </div>
      </div>

      <div class="section">
        <h2>Executive Overview</h2>
        <p>${this.sanitizeText(cadenceSummary)}</p>
        <p>
          Schedule performance is ${this.sanitizeText(spiLabel)}, while cost performance index (CPI) is ${cpi.toFixed(2)}.
          ${this.sanitizeText(scheduleInsight)}
        </p>
        <p>${this.sanitizeText(spiExplanation)}</p>
        <p>
          Project timeline: ${this.sanitizeText(projectStartText)} to ${this.sanitizeText(projectEndText)}.
          Current risk posture: <strong>${this.sanitizeText(riskLevel)}</strong>.
        </p>
        </div>

      <div class="section">
        <h2>Key Performance Scorecard</h2>
        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">Schedule</div>
            <div class="kpi-value">${this.sanitizeText(scheduleStatus)}</div>
            <div class="kpi-meta">${this.sanitizeText(spiLabel)} • Variance ${formatCurrency(scheduleVariance)}</div>
        </div>
          <div class="kpi-card">
            <div class="kpi-label">Cost</div>
            <div class="kpi-value">${this.sanitizeText(costStatus)}</div>
            <div class="kpi-meta">CPI ${cpi.toFixed(2)} • Spend ${formatPercent(budgetUtilization)}</div>
        </div>
          <div class="kpi-card">
            <div class="kpi-label">Progress</div>
            <div class="kpi-value">${progressPercent}%</div>
            <div class="kpi-meta">${completedTasks} of ${totalTasks || 0} tasks complete</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Risk</div>
            <div class="kpi-value">${this.sanitizeText(riskLevel)}</div>
            <div class="kpi-meta">${this.sanitizeText(momentumInsight)}</div>
          </div>
        </div>
      </div>

      <div class="section two-column">
        <div class="card">
          <h3>Financial Snapshot</h3>
          <table>
            <tbody>
              ${financeRowsMarkup}
            </tbody>
          </table>
        </div>
        <div class="card">
          <h3>Priority Actions</h3>
          <ol class="steps">
            ${actionItemsMarkup}
          </ol>
        </div>
      </div>

      <div class="section two-column">
        <div class="card">
          <h3>Upcoming Milestones</h3>
          <table>
            <thead>
              <tr>
                <th style="width:38%;">Milestone</th>
                <th style="width:16%;">Status</th>
                <th style="width:18%;">Start</th>
                <th style="width:18%;">Finish</th>
                <th style="width:10%;">Progress</th>
              </tr>
            </thead>
            <tbody>
              ${upcomingRows}
            </tbody>
          </table>
        </div>
        <div class="card">
          <h3>Risk Outlook</h3>
          <p><strong>Current Level:</strong> ${this.sanitizeText(riskLevel)}</p>
          <p>${this.sanitizeText(riskNarrative)}</p>
          <p><strong>Watchpoints:</strong> ${this.sanitizeText(costInsight)}</p>
        </div>
      </div>

      <div class="section">
        <h2>Critical Task Watchlist</h2>
        <table>
          <thead>
            <tr>
              <th style="width:32%;">Activity</th>
              <th style="width:14%;">Status</th>
              <th style="width:12%;">Progress</th>
              <th style="width:16%;">Target Finish</th>
              <th style="width:12%;">Risk</th>
              <th style="width:14%;">Cost (Var)</th>
            </tr>
          </thead>
          <tbody>
            ${atRiskRows}
          </tbody>
        </table>
      </div>

      <div class="footer">Prepared with Nivel Performance Intelligence · ${generatedDate}</div>
    </div>
  </div>
</body>
</html>`;
  }
  
  // Calculate task risk level for reporting
  private calculateTaskRisk(task: Task): 'low' | 'medium' | 'high' | 'critical' {
    const progress = task.progressPercent || 0;
    const estimatedCost = this.parseMoney(task.estimatedCost);
    const actualCost = this.parseMoney(task.actualCost);
    const costVariance = estimatedCost > 0 ? ((actualCost - estimatedCost) / estimatedCost * 100) : 0;
    const dynamicStatus = getTaskStatus(task, new Date());
    
    if (costVariance > 30 || (dynamicStatus === 'at-risk' && progress < 50)) return 'critical';
    if (costVariance > 20 || dynamicStatus === 'at-risk') return 'high';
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
          const pdfFilename = `${filename}.pdf`;
          const htmlContent = await this.generatePDFContent(data);
          try {
            if (typeof window !== 'undefined' && (window as any).jsPDF) {
              console.log('📄 Using jsPDF for PDF generation...');
              const { jsPDF } = (window as any);
              const doc = new jsPDF();
              doc.html(htmlContent, {
                callback: function (doc: any) {
                  doc.save(pdfFilename);
                },
                x: 10,
                y: 10,
              });
            } else {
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

                const waitForImages = () => new Promise<void>((resolve) => {
                  const imgs = Array.from(printWindow!.document.images || []);
                  if (imgs.length === 0) return resolve();
                  let loaded = 0;
                  imgs.forEach((img) => {
                    if ((img as any).complete) {
                      loaded++;
                      if (loaded === imgs.length) resolve();
                    } else {
                      img.addEventListener('load', () => {
                        loaded++;
                        if (loaded === imgs.length) resolve();
                      });
                      img.addEventListener('error', () => {
                        loaded++;
                        if (loaded === imgs.length) resolve();
                      });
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
            console.log('📄 Falling back to HTML download...');
            this.downloadFile(htmlContent, `${filename}.html`, 'text/html');
            throw new Error('PDF generation failed. HTML version downloaded instead. Please use browser print function to save as PDF.');
          }
          console.log('✅ PDF export completed via fallback');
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
