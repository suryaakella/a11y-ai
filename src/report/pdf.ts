import puppeteer from 'puppeteer';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

export async function generatePDFReport(
  htmlFilePath: string,
  outputPath: string
): Promise<string> {
  if (!config.PDF_ENABLE) {
    throw new Error('PDF generation is disabled');
  }
  
  logger.info({ htmlFilePath, outputPath }, 'Generating PDF report');
  
  let browser;
  
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    
    const page = await browser.newPage();
    
    // Load the HTML file
    await page.goto(`file://${htmlFilePath}`, {
      waitUntil: 'networkidle0',
    });
    
    // Generate PDF
    await page.pdf({
      path: outputPath,
      format: 'A4',
      printBackground: true,
      margin: {
        top: '20mm',
        right: '20mm',
        bottom: '20mm',
        left: '20mm',
      },
    });
    
    logger.info({ outputPath }, 'PDF report generated successfully');
    
    return outputPath;
  } catch (error) {
    logger.error({ error }, 'Failed to generate PDF report');
    throw new Error(`PDF generation failed: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}
