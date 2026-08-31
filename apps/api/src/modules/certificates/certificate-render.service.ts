import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import * as Handlebars from 'handlebars';
import puppeteer from 'puppeteer-core';

export interface CertificatePdfVariables {
  studentName: string;
  courseTitle: string;
  certificateId: string;
  issuedAt: string;
  issuerName: string;
  issuerTitle: string;
  authorizedBy: string;
  verifyUrl: string;
  appName: string;
  year: number;
  revoked: boolean;
  mode: string;
  totalHours: number;
  hasDateRange: boolean;
  startDate?: string;
  endDate?: string;
}

export interface RenderedCertificate {
  buffer: Buffer;
  filename: string;
  contentType: string;
}

@Injectable()
export class CertificateRenderService {
  private readonly logger = new Logger(CertificateRenderService.name);
  private readonly templateDir: string;
  private readonly template: Handlebars.TemplateDelegate;
  private readonly browserPath: string;
  private readonly assetDataUris: Record<string, string>;

  constructor(private readonly configService: ConfigService) {
    this.templateDir = this.resolveTemplateDir();
    const source = fs.readFileSync(
      path.join(this.templateDir, 'certificate.html'),
      'utf8',
    );
    this.template = Handlebars.compile(source);
    this.browserPath = this.resolveBrowserPath();
    this.assetDataUris = {
      medallionImg: this.readAssetAsDataUri('medallion.png'),
      logoImg: this.readAssetAsDataUri('logo.png'),
      signatureImg: this.readAssetAsDataUri('signature.png'),
    };
  }

  renderHtml(variables: CertificatePdfVariables): string {
    return this.template({ ...variables, ...this.assetDataUris });
  }

  private readAssetAsDataUri(filename: string): string {
    const buffer = fs.readFileSync(
      path.join(this.templateDir, 'assets', filename),
    );
    return `data:image/png;base64,${buffer.toString('base64')}`;
  }

  async renderPdf(variables: CertificatePdfVariables): Promise<Buffer> {
    let browser;
    try {
      browser = await puppeteer.launch({
        executablePath: this.browserPath,
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
        ],
      });
    } catch (error) {
      this.logger.error(
        `Failed to launch certificate renderer: ${(error as Error).message}`,
      );
      throw new ServiceUnavailableException(
        'Certificate PDF rendering is unavailable. Configure CERTIFICATE_PDF_BROWSER_PATH or install a supported browser.',
      );
    }

    try {
      const page = await browser.newPage();
      await page.setContent(this.renderHtml(variables), {
        waitUntil: 'domcontentloaded',
      });
      const pdf = await page.pdf({
        format: 'A4',
        landscape: true,
        printBackground: true,
        preferCSSPageSize: true,
      });
      return Buffer.from(pdf);
    } catch (error) {
      this.logger.error(
        `Failed to render certificate PDF: ${(error as Error).message}`,
      );
      throw new ServiceUnavailableException('Failed to render certificate PDF');
    } finally {
      await browser.close();
    }
  }

  private resolveBrowserPath(): string {
    const candidates = [
      this.configService.get<string>('CERTIFICATE_PDF_BROWSER_PATH'),
      process.env.CHROME_PATH,
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ];

    for (const candidate of candidates) {
      if (candidate && fs.existsSync(candidate)) {
        return candidate;
      }
    }

    throw new ServiceUnavailableException(
      'No supported browser found for certificate PDF rendering. Install Google Chrome / Microsoft Edge or set CERTIFICATE_PDF_BROWSER_PATH.',
    );
  }

  private resolveTemplateDir(): string {
    const candidates = [
      path.resolve(process.cwd(), 'templates', 'certificate'),
      path.resolve(process.cwd(), 'apps', 'api', 'templates', 'certificate'),
      path.resolve(__dirname, '..', '..', '..', 'templates', 'certificate'),
      path.resolve(__dirname, '..', '..', '..', '..', 'templates', 'certificate'),
    ];

    for (const candidate of candidates) {
      if (fs.existsSync(path.join(candidate, 'certificate.html'))) {
        return candidate;
      }
    }

    throw new Error(
      `Certificate template directory not found. Looked in: ${candidates.join(', ')}`,
    );
  }
}
