import { parserConfig } from '@libs/config/src';
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { chromium } from 'playwright';

@Injectable()
export class HttpService implements OnModuleDestroy {
  private readonly logger = new Logger(HttpService.name);
  private browser: any | null = null;
  private proxyList: string[];
  private proxyTimeout: number;
  private currentProxyIndex = 0;
  private proxyLastUsed: Map<string, number> = new Map();

  // User agents rotation
  private readonly userAgents = [
    // Chrome on Windows
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    // Firefox on Windows
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:135.0) Gecko/20100101 Firefox/135.0',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:134.0) Gecko/20100101 Firefox/134.0',
    // Safari on macOS
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4_1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4.1 Safari/605.1.15',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4_1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3 Safari/605.1.15',
    // Chrome on macOS
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36',
    // Chrome on Linux
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36',
    // Edge on Windows
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36 Edg/133.0.0.0',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36 Edg/132.0.0.0',
  ];

  constructor() {
    this.proxyList = parserConfig().proxyList;
    this.proxyTimeout = parserConfig().proxyTimeout;

    this.logger.log(`HttpService initialized with ${this.proxyList.length} proxies`);
    if (this.proxyList.length > 0) {
      this.logger.log(`Proxy timeout: ${this.proxyTimeout}ms`);
      this.logger.log(`Configured proxies: ${this.proxyList.length}`);
    } else {
      this.logger.warn('No proxies configured - using direct connection');
    }
  }

  async onModuleDestroy() {
    if (this.browser && this.browser.isConnected()) {
      await this.browser.close();
      this.browser = null;
    }
  }

  /**
   * Get a random user agent from the pool
   */
  private getRandomUserAgent(): string {
    return this.userAgents[Math.floor(Math.random() * this.userAgents.length)];
  }

  private getNextProxy(): string | undefined {
    if (this.proxyList.length === 0) return undefined;

    const now = Date.now();
    let attempts = 0;
    
    while (attempts < this.proxyList.length) {
      const proxy = this.proxyList[this.currentProxyIndex % this.proxyList.length];
      const lastUsed = this.proxyLastUsed.get(proxy) || 0;
      
      this.currentProxyIndex++;
      
      if (now - lastUsed >= this.proxyTimeout) {
        this.proxyLastUsed.set(proxy, now);
        return proxy;
      }
      
      attempts++;
    }
    
    const proxy = this.proxyList[this.currentProxyIndex % this.proxyList.length];
    this.currentProxyIndex++;
    this.proxyLastUsed.set(proxy, now);
    return proxy;
  }

  private async getBrowser(proxy?: string, userAgent?: string): Promise<any> {
    // Always create new browser instance for stability in Docker
    if (this.browser && this.browser.isConnected()) {
      await this.browser.close();
      this.browser = null;
    }

    const launchOptions = {
      headless: true,
      executablePath: parserConfig().playwrightChromiumExecutablePath,
      ignoreDefaultArgs: ['--enable-automation'],
      args: [
        '--disable-blink-features=AutomationControlled',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu',
        '--no-sandbox',
        '--disable-software-rasterizer',
        '--use-gl=swiftshader',
        '--disable-features=VizDisplayCompositor',
        '--disable-setuid-sandbox',
        '--disable-extensions',
        '--disable-background-networking',
        '--disable-default-apps',
        '--disable-sync',
        '--no-startup-window',
        '--window-size=1920,1080',
      ],
      env: {
        ...process.env,
        CHROMIUM_FLAGS: '--disable-gpu --no-sandbox',
      },
    };

    this.browser = await chromium.launch(launchOptions);
    return this.browser;
  }

  async get(url: string, maxRetries = 3): Promise<{ data: string; status: number }> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      let context: any = null;
      let page: any = null;

      try {
        // Get fresh user agent for each request
        const userAgent = this.getRandomUserAgent();
        
        // If no proxies configured, all attempts are direct
        // If proxies configured: attempt 1 is direct, then try proxies
        const proxy = (this.proxyList.length > 0 && attempt > 1) ? this.getNextProxy() : undefined;
        const proxyLabel = proxy ? `proxy:${proxy}` : 'direct';

        this.logger.debug(`Attempting request via ${proxyLabel} with UA: ${userAgent.substring(0, 50)}... (attempt ${attempt}/${maxRetries})`);

        // Create fresh browser instance for each attempt
        const browser = await this.getBrowser(proxy, userAgent);
        
        context = await browser.newContext({
          viewport: { width: 1920, height: 1080 },
          userAgent: userAgent,
          locale: 'en-US',
          timezoneId: 'America/New_York',
          proxy: proxy ? { server: `http://${proxy}` } : undefined,
          bypassCSP: true,
          hasTouch: false,
          isMobile: false,
        });

        page = await context.newPage();

        // Add stealth scripts
        await page.addInitScript(() => {
          Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
          Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3] });
          Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] });
        });

        const response = await page.goto(url, {
          waitUntil: 'domcontentloaded',
          timeout: parserConfig().timeout,
        });

        // Additional wait for dynamic content
        await page.waitForTimeout(2000);

        // Scroll page to load dynamic content (reviews, etc.)
        if (url.includes('product-reviews')) {
          await page.evaluate(async () => {
            await new Promise((resolve) => {
              let total = 0;
              const interval = setInterval(() => {
                window.scrollBy(0, 500);
                total += 500;
                if (total >= 2000 || document.documentElement.scrollHeight - window.innerHeight <= window.scrollY + 500) {
                  clearInterval(interval);
                  resolve(true);
                }
              }, 500);
            });
          });
          await page.waitForTimeout(2000);
        }

        if (!response) {
          throw new Error('Page navigation failed');
        }

        const status = response.status();

        if (status === 429 || status === 503 || status === 529) {
          this.logger.warn(`HTTP ${status} on ${proxyLabel}, switching proxy`);
          await context.close().catch(() => {});
          continue;
        }

        if (status >= 400) {
          throw new Error(`HTTP ${status}`);
        }

        // Wait for content to load
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});

        const content = await page.content();
        await context.close().catch(() => {});

        this.logger.log(`Successfully fetched ${url} via ${proxyLabel}`);
        return { data: content, status };
      } catch (error: any) {
        lastError = error;
        this.logger.warn(`Request failed (attempt ${attempt}/${maxRetries}): ${error.message}`);

        // Clean up page and context on error
        if (page) {
          await page.close().catch(() => {});
        }
        if (context) {
          await context.close().catch(() => {});
        }

        if (attempt < maxRetries) {
          await this.sleep(2000);
        }
      }
    }

    throw new Error(`Failed after ${maxRetries} attempts: ${lastError?.message}`);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
