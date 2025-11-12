import os from 'os';
import path from 'path';
import {
  Browser as PuppeteerBrowser,
  detectBrowserPlatform,
  getInstalledBrowsers,
  install as installBrowser,
  resolveBuildId,
} from '@puppeteer/browsers';

type HeadlessEngineName = 'puppeteer' | 'playwright' | 'lambda-chromium';

interface RenderResult {
  buffer: Buffer;
  engine: HeadlessEngineName;
}

interface RenderUrlOptions {
  waitUntilReady?: string;
  timeoutMs?: number;
  format?: string;
  printBackground?: boolean;
  viewport?: {
    width: number;
    height: number;
    deviceScaleFactor?: number;
  };
}

interface HeadlessEngine {
  name: HeadlessEngineName;
  renderHtml(html: string): Promise<Buffer>;
  renderUrl(url: string, options?: RenderUrlOptions): Promise<Buffer>;
}

let chromePrepared = false;
let chromeInstallPromise: Promise<void> | null = null;

function resolvePuppeteerCacheDir(puppeteerModule: any): string {
  return (
    process.env.PUPPETEER_CACHE_DIR ||
    process.env.PUPPETEER_DOWNLOAD_PATH ||
    puppeteerModule?.configuration?.cacheDirectory ||
    puppeteerModule?.defaultDownloadPath ||
    path.join(os.homedir(), '.cache', 'puppeteer')
  );
}

async function ensureChromeAvailable(puppeteerModule: any): Promise<void> {
  if (chromePrepared) return;
  if (!chromeInstallPromise) {
    chromeInstallPromise = (async () => {
      const platform = detectBrowserPlatform();
      if (!platform) {
        throw new Error('Unsupported platform for Chrome download');
      }

      const cacheDir = resolvePuppeteerCacheDir(puppeteerModule);
      const installed = await getInstalledBrowsers({
        browser: PuppeteerBrowser.CHROME,
        cacheDir,
      });

      const desiredBuild = puppeteerModule?.configuration?.chrome?.version || 'latest';
      const buildId = await resolveBuildId(PuppeteerBrowser.CHROME, platform, desiredBuild);
      const alreadyPresent = installed.some(
        (entry) => entry.browser === PuppeteerBrowser.CHROME && entry.platform === platform && entry.buildId === buildId,
      );
      if (alreadyPresent) {
        chromePrepared = true;
        return;
      }

      console.log(`⬇️ Installing Chrome ${buildId} for server-side PDF exports (cache: ${cacheDir})`);
      let lastLogged = -1;
      await installBrowser({
        browser: PuppeteerBrowser.CHROME,
        cacheDir,
        platform,
        buildId,
        downloadProgressCallback: (downloadedBytes: number, totalBytes: number) => {
          if (!totalBytes) return;
          const percent = Math.floor((downloadedBytes / totalBytes) * 100);
          if (percent >= lastLogged + 10) {
            lastLogged = percent;
            const mb = (downloadedBytes / (1024 * 1024)).toFixed(1);
            const totalMb = (totalBytes / (1024 * 1024)).toFixed(1);
            console.log(`   ↳ download progress ${percent}% (${mb}MB / ${totalMb}MB)`);
          }
        },
      });
      chromePrepared = true;
      console.log(`✅ Chrome ${buildId} ready for Puppeteer exports`);
    })();
  }

  try {
    await chromeInstallPromise;
  } catch (error) {
    chromePrepared = false;
    console.error('❌ Failed to auto-install Chrome for Puppeteer:', error);
    throw error;
  } finally {
    chromeInstallPromise = null;
  }
}

async function tryLoadModule(moduleName: string): Promise<any | null> {
  const specifier: string = moduleName;
  try {
    return await import(specifier);
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    const message = typeof err?.message === 'string' ? err.message : '';
    const notFound =
      err?.code === 'ERR_MODULE_NOT_FOUND' ||
      message.includes(`Cannot find package '${moduleName}'`) ||
      message.includes(`Cannot find module '${moduleName}'`);
    if (notFound) {
      return null;
    }
    throw error;
  }
}

async function tryLoadPuppeteer(): Promise<HeadlessEngine | null> {
  const mod = await tryLoadModule('puppeteer');
  if (!mod) return null;

  const puppeteer = (mod as any).default ?? mod;
  if (typeof puppeteer?.launch !== 'function') {
    return null;
  }

  try {
    await ensureChromeAvailable(puppeteer);
  } catch (error) {
    console.error('❌ Puppeteer is unavailable for PDF exports:', error);
    return null;
  }

  return {
    name: 'puppeteer',
    async renderHtml(html: string) {
      const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      });

      try {
        const page = await browser.newPage();
        try {
          await page.setContent(html, { waitUntil: 'networkidle0' });
          const pdf: Buffer = await page.pdf({ format: 'A4', printBackground: true });
          return Buffer.from(pdf);
        } finally {
          await page.close();
        }
      } finally {
        await browser.close();
      }
    },
    async renderUrl(url: string, options?: RenderUrlOptions) {
      const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      });

      try {
        const page = await browser.newPage();
        try {
          if (options?.viewport) {
            await page.setViewport({
              width: options.viewport.width,
              height: options.viewport.height,
              deviceScaleFactor: options.viewport.deviceScaleFactor ?? 1,
            });
          }
          await page.goto(url, { waitUntil: 'networkidle0' });
          if (options?.waitUntilReady) {
            await page.waitForFunction(options.waitUntilReady, { timeout: options.timeoutMs ?? 30000 });
          }
          const pdfOptions: Record<string, unknown> = {
            format: options?.format ?? 'A4',
            printBackground: options?.printBackground ?? true,
          };
          const pdf: Buffer = await page.pdf(pdfOptions);
          return Buffer.from(pdf);
        } finally {
          await page.close();
        }
      } finally {
        await browser.close();
      }
    },
  };
}

async function tryLoadLambdaChromium(): Promise<HeadlessEngine | null> {
  const [chromiumMod, puppeteerMod] = await Promise.all([
    tryLoadModule('@sparticuz/chromium'),
    tryLoadModule('puppeteer-core'),
  ]);

  if (!chromiumMod || !puppeteerMod) {
    return null;
  }

  const chromium = (chromiumMod as any).default ?? chromiumMod;
  const puppeteer = (puppeteerMod as any).default ?? puppeteerMod;
  if (typeof puppeteer?.launch !== 'function') {
    return null;
  }

  const launchWithChromium = async () => {
    const executablePath = await chromium.executablePath();
    return puppeteer.launch({
      args: chromium.args,
      defaultViewport: chromium.defaultViewport ?? { width: 1280, height: 720 },
      executablePath,
      headless: chromium.headless ?? true,
      ignoreHTTPSErrors: true,
    });
  };

  return {
    name: 'lambda-chromium',
    async renderHtml(html: string) {
      const browser = await launchWithChromium();
      try {
        const page = await browser.newPage();
        try {
          await page.setContent(html, { waitUntil: 'networkidle0' });
          const pdf: Buffer = await page.pdf({ format: 'A4', printBackground: true });
          return Buffer.from(pdf);
        } finally {
          await page.close();
        }
      } finally {
        await browser.close();
      }
    },
    async renderUrl(url: string, options?: RenderUrlOptions) {
      const browser = await launchWithChromium();
      try {
        const page = await browser.newPage();
        try {
          if (options?.viewport) {
            await page.setViewport({
              width: options.viewport.width,
              height: options.viewport.height,
              deviceScaleFactor: options.viewport.deviceScaleFactor ?? 1,
            });
          }
          await page.goto(url, { waitUntil: 'networkidle0' });
          if (options?.waitUntilReady) {
            await page.waitForFunction(options.waitUntilReady, { timeout: options.timeoutMs ?? 30000 });
          }
          const pdfOptions: Record<string, unknown> = {
            format: options?.format ?? 'A4',
            printBackground: options?.printBackground ?? true,
          };
          const pdf: Buffer = await page.pdf(pdfOptions);
          return Buffer.from(pdf);
        } finally {
          await page.close();
        }
      } finally {
        await browser.close();
      }
    },
  };
}

async function tryLoadPlaywright(): Promise<HeadlessEngine | null> {
  const mod = await tryLoadModule('playwright');
  if (!mod) return null;

  const chromium = (mod as any).chromium;
  if (!chromium || typeof chromium.launch !== 'function') {
    return null;
  }

  return {
    name: 'playwright',
    async renderHtml(html: string) {
      const browser = await chromium.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      });

      try {
        const context = await browser.newContext();
        try {
          const page = await context.newPage();
          try {
            await page.setContent(html, { waitUntil: 'networkidle' });
            const pdf: Buffer = await page.pdf({ format: 'A4', printBackground: true });
            return Buffer.from(pdf);
          } finally {
            await page.close();
          }
        } finally {
          await context.close();
        }
      } finally {
        await browser.close();
      }
    },
    async renderUrl(url: string, options?: RenderUrlOptions) {
      const browser = await chromium.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      });

      try {
        const context = await browser.newContext({
          viewport: options?.viewport
            ? {
                width: options.viewport.width,
                height: options.viewport.height,
                deviceScaleFactor: options.viewport.deviceScaleFactor ?? 1,
              }
            : undefined,
        });
        try {
          const page = await context.newPage();
          try {
            await page.goto(url, { waitUntil: 'networkidle' });
            if (options?.waitUntilReady) {
              await page.waitForFunction(options.waitUntilReady, { timeout: options.timeoutMs ?? 30000 });
            }
            const pdfOptions: Record<string, unknown> = {
              format: options?.format ?? 'A4',
              printBackground: options?.printBackground ?? true,
            };
            const pdf: Buffer = await page.pdf(pdfOptions);
            return Buffer.from(pdf);
          } finally {
            await page.close();
          }
        } finally {
          await context.close();
        }
      } finally {
        await browser.close();
      }
    },
  };
}

/**
 * Attempts to render HTML to PDF using any available engine (Puppeteer, Lambda Chromium, Playwright).
 * Throws if neither engine is available.
 */
export async function renderPdfFromHtml(html: string): Promise<RenderResult> {
  const engines = await collectEngines();
  if (engines.length === 0) {
    throw new Error(
      'No headless browser available. Install either "puppeteer", "@sparticuz/chromium", or "playwright" to enable PDF exports.'
    );
  }

  let lastError: unknown;
  for (const engine of engines) {
    try {
      const buffer = await engine.renderHtml(html);
      return { buffer, engine: engine.name };
    } catch (error) {
      lastError = error;
      console.error(`❌ ${engine.name} failed to render HTML PDF:`, error);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('All headless engines failed to render HTML PDF');
}

export async function renderPdfFromUrl(url: string, options?: RenderUrlOptions): Promise<RenderResult> {
  const engines = await collectEngines();
  if (engines.length === 0) {
    throw new Error(
      'No headless browser available. Install either "puppeteer", "@sparticuz/chromium", or "playwright" to enable PDF exports.'
    );
  }

  let lastError: unknown;
  for (const engine of engines) {
    try {
      const buffer = await engine.renderUrl(url, options);
      return { buffer, engine: engine.name };
    } catch (error) {
      lastError = error;
      console.error(`❌ ${engine.name} failed to render URL PDF:`, error);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('All headless engines failed to render URL PDF');
}

export async function detectAvailablePdfEngine(): Promise<HeadlessEngineName | null> {
  const engines = await collectEngines();
  return engines.length > 0 ? engines[0].name : null;
}

async function collectEngines(): Promise<HeadlessEngine[]> {
  const engines: HeadlessEngine[] = [];
  const puppeteerEngine = await tryLoadPuppeteer();
  if (puppeteerEngine) engines.push(puppeteerEngine);

  const lambdaEngine = await tryLoadLambdaChromium();
  if (lambdaEngine) engines.push(lambdaEngine);

  const playwrightEngine = await tryLoadPlaywright();
  if (playwrightEngine) engines.push(playwrightEngine);

  return engines;
}
