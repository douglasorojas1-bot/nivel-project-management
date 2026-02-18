import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { exportService } from '../export-service';

const originalCreateElement = document.createElement.bind(document);
const originalURL = globalThis.URL;
const originalFetch = globalThis.fetch;
const OriginalImage = globalThis.Image;

const createMockFetch = () => {
  const responses: Array<any> = [];
  const mock = vi.fn((..._args: any[]) => {
    const response = responses.shift();
    if (!response) {
      return Promise.resolve({ ok: false });
    }
    return Promise.resolve(response);
  });
  const api = {
    mock,
    queue(response: any) {
      responses.push(response);
      return api;
    },
  };
  return api;
};

const mockFetchResponse = (body: any, init: Partial<Response> = {}) => ({
  ok: init.ok ?? true,
  status: init.status ?? 200,
  json: async () => body,
  blob: async () => new Blob([JSON.stringify(body)]),
});

describe('exportService helpers', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    if (originalFetch) {
      globalThis.fetch = originalFetch;
    } else {
      // @ts-expect-error allow cleanup
      delete (globalThis as any).fetch;
    }
    globalThis.URL = originalURL as any;
    if (OriginalImage) {
      globalThis.Image = OriginalImage;
    }
  });

  it('sanitises chart labels in generateGanttChartHTML', () => {
    const html = exportService.generateGanttChartHTML(
      [
        {
          id: 1,
          name: '<script>alert(1)</script>',
          startDate: new Date('2024-01-01').toISOString(),
          endDate: new Date('2024-01-10').toISOString(),
          status: 'at-risk',
        } as any,
      ],
      {
        id: 99,
        name: 'Alpha <Project>',
        startDate: new Date('2024-01-01').toISOString(),
        endDate: new Date('2024-02-01').toISOString(),
      } as any
    );

    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('Alpha &lt;Project&gt;');
  });

  it('sanitises fields in generateTaskGridHTML', () => {
    const html = exportService.generateTaskGridHTML(
      [
        {
          id: 2,
          name: 'Pump <install>',
          status: 'complete',
          startDate: new Date('2024-01-05').toISOString(),
          endDate: new Date('2024-01-06').toISOString(),
          progressPercent: 100,
          description: 'Completed "successfully"',
        } as any,
      ],
      {
        id: 77,
        name: 'Prime & Build',
      } as any
    );

    expect(html).toContain('Pump &lt;install&gt;');
    expect(html).toContain('Completed &quot;successfully&quot;');
    expect(html).not.toContain('<install>');
  });

  it('requestServerPdf resolves true when server job completes', async () => {
    const { mock: fetchMock, queue } = createMockFetch();

    queue(mockFetchResponse({ jobId: 'job-123' }))
      .queue(mockFetchResponse({ status: 'done' }))
      .queue({ ok: true, blob: async () => new Blob(['pdf']) });

    vi.stubGlobal('fetch', fetchMock);

    const createObjectURL = vi.fn(() => 'blob://url');
    const revokeObjectURL = vi.fn();
    const appendSpy = vi.spyOn(document.body, 'appendChild');
    const removeSpy = vi.spyOn(document.body, 'removeChild');
    const clickSpy = vi.fn();

    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL } as any);

    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      if (tagName === 'a') {
        return {
          set href(value: string) {
            (this as any)._href = value;
          },
          get href() {
            return (this as any)._href;
          },
          download: '',
          click: clickSpy,
        } as any;
      }
      return originalCreateElement(tagName);
    });

    const promise = exportService.requestServerPdf('<html></html>', 'report.pdf');
    await vi.advanceTimersByTimeAsync(800);
    const result = await promise;

    expect(result).toBe(true);
    expect(createObjectURL).toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(appendSpy).toHaveBeenCalledTimes(1);
    expect(removeSpy).toHaveBeenCalledTimes(1);
  });

  it('requestServerPdf returns false on failure status', async () => {
    const { mock: fetchMock, queue } = createMockFetch();
    queue({ ok: false });
    vi.stubGlobal('fetch', fetchMock);

    const result = await exportService.requestServerPdf('<html></html>', 'fail.pdf');
    expect(result).toBe(false);
  });

  it('saveImageAsPdf writes scaled image to jsPDF', async () => {
    const addImage = vi.fn();
    const save = vi.fn();
    const setFont = vi.fn();
    const setFontSize = vi.fn();
    const text = vi.fn();

    class MockJsPDF {
      setFont = setFont;
      setFontSize = setFontSize;
      text = text;
      addImage = addImage;
      save = save;

      constructor(_options: unknown) {}
    }

    vi.doMock('jspdf', () => ({
      jsPDF: MockJsPDF,
    }), { virtual: true });

    class MockImage {
      onload: (() => void) | null = null;
      onerror: ((error?: any) => void) | null = null;
      decoding: string = 'auto';
      width = 200;
      height = 100;
      get naturalWidth() {
        return this.width;
      }
      get naturalHeight() {
        return this.height;
      }
      set src(_value: string) {
        if (this.onload) {
          this.onload();
        }
      }
    }

    vi.stubGlobal('Image', MockImage as any);

    const base64Pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4AWP4//8/AwAI/AL+ORdz8gAAAABJRU5ErkJggg==';

    await exportService.saveImageAsPdf(base64Pixel, {
      filename: 'image.pdf',
      orientation: 'landscape',
      title: 'Sample Chart',
      subtitle: 'Auto-generated'
    });

    expect(setFont).toHaveBeenCalled();
    expect(setFontSize).toHaveBeenCalled();
    expect(text).toHaveBeenCalledWith('Sample Chart', expect.any(Number), expect.any(Number), { align: 'center' });
    expect(addImage).toHaveBeenCalledWith(expect.any(String), 'PNG', expect.any(Number), expect.any(Number), expect.any(Number), expect.any(Number), undefined, 'SLOW');
    expect(save).toHaveBeenCalledWith('image.pdf');
  });
});
