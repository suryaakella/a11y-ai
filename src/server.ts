import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { z } from 'zod';
import { config, isDevelopment } from './config.js';
import { logger } from './utils/logger.js';
import { scanPSI } from './providers/psi.js';
import { scanWAVE } from './providers/wave.js';
import { scanDemo } from './providers/demo.js';
import { normalizeIssues } from './normalize/index.js';
import { enrichIssuesWithAI } from './llm/enrich.js';
import { generateHTMLReport } from './report/html.js';
import { generatePDFReport } from './report/pdf.js';
import { 
  createReportDirectory, 
  saveReport, 
  createLatestSymlink, 
  getRelativePath 
} from './storage/fs.js';
import { ScanRequest, ScanResponse, HealthResponse } from './types.js';

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info({
      method: req.method,
      url: req.url,
      status: res.statusCode,
      duration,
    }, 'HTTP request');
  });
  next();
});

// Health endpoint
app.get('/health', (req, res) => {
  const health: HealthResponse = {
    ok: true,
    uptime: process.uptime(),
    version: process.env.npm_package_version || '1.0.0',
  };
  
  res.json(health);
});

// Validation schemas
const scanRequestSchema = z.object({
  url: z.string().url('Invalid URL format'),
  strategy: z.enum(['mobile', 'desktop']).optional().default('mobile'),
  providers: z.array(z.enum(['psi', 'demo'])).optional().default(['demo']),
  ai: z.object({
    enabled: z.boolean().optional().default(true),
    model: z.string().optional(),
  }).optional().default({ enabled: true }),
});

// Scan endpoint
app.post('/scan', async (req, res) => {
  const requestId = `req-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  
  try {
    // Validate request
    const validatedRequest: ScanRequest = scanRequestSchema.parse(req.body);
    const { url, strategy, providers, ai } = validatedRequest;
    
    logger.info({ requestId, url, strategy, providers, ai }, 'Starting accessibility scan');
    
    // Validate URL
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      return res.status(400).json({
        error: 'Invalid URL',
        message: 'URL must start with http:// or https://',
      });
    }
    
    // Run provider scans concurrently
    const scanPromises = providers!.map(async (provider) => {
      try {
        switch (provider) {
          case 'psi':
            return { provider, result: await scanPSI(url, strategy!) };
          case 'demo':
            return { provider, result: await scanDemo(url) };
          default:
            throw new Error(`Unknown provider: ${provider}`);
        }
      } catch (error) {
        logger.warn({ requestId, provider, error }, 'Provider scan failed');
        return { provider, result: null, error: error instanceof Error ? error.message : String(error) };
      }
    });
    
    const scanResults = await Promise.all(scanPromises);
    
    // Collect successful results
    const allIssues: any[] = [];
    let score: number | undefined;
    const providersUsed: string[] = [];
    
    for (const { provider, result, error } of scanResults) {
      if (result && !error) {
        providersUsed.push(provider);
        if (result && 'score' in result && result.score !== undefined) {
          score = result.score;
        }
        if (result.issues) {
          allIssues.push(...result.issues);
        }
      } else {
        logger.warn({ requestId, provider, error }, 'Provider failed');
      }
    }
    
    if (providersUsed.length === 0) {
      return res.status(500).json({
        error: 'All providers failed',
        message: 'Unable to scan the URL with any configured provider',
      });
    }
    
    // Normalize and deduplicate issues
    const normalized = normalizeIssues(allIssues);
    
    // AI enrichment
    let enrichedIssues = normalized.issues;
    if (ai?.enabled && config.LLM_ENABLE) {
      try {
        enrichedIssues = await enrichIssuesWithAI(normalized.issues);
      } catch (error) {
        logger.warn({ requestId, error }, 'AI enrichment failed, continuing without');
      }
    }
    
    // Create report directory
    const reportDir = await createReportDirectory();
    const timestamp = new Date().toISOString();
    
    // Generate reports
    const htmlContent = generateHTMLReport(url, providersUsed, score, enrichedIssues, timestamp);
    const htmlPath = await saveReport(reportDir, 'index.html', htmlContent);
    
    // Save JSON report
    const jsonReport = {
      url,
      timestamp,
      providersUsed,
      score,
      summary: {
        score,
        issues: {
          total: enrichedIssues.length,
          p0: enrichedIssues.filter(i => i.ai?.priority === 'P0' || i.impact === 'critical').length,
          p1: enrichedIssues.filter(i => i.ai?.priority === 'P1' || i.impact === 'serious').length,
          p2: enrichedIssues.filter(i => i.ai?.priority === 'P2' || ['moderate', 'minor', 'unknown'].includes(i.impact)).length,
        },
      },
      issues: enrichedIssues,
    };
    
    const jsonPath = await saveReport(reportDir, 'report.json', JSON.stringify(jsonReport, null, 2));
    
    // Generate PDF if enabled
    let pdfPath: string | undefined;
    if (config.PDF_ENABLE) {
      try {
        pdfPath = await generatePDFReport(htmlPath, `${reportDir}/report.pdf`);
      } catch (error) {
        logger.warn({ requestId, error }, 'PDF generation failed');
      }
    }
    
    // Create latest symlink
    await createLatestSymlink(reportDir);
    
    // Prepare response
    const response: ScanResponse = {
      url,
      summary: jsonReport.summary,
      providersUsed,
      reportPaths: {
        html: getRelativePath(htmlPath),
        json: getRelativePath(jsonPath),
        pdf: pdfPath ? getRelativePath(pdfPath) : undefined,
        dir: getRelativePath(reportDir),
      },
      issues: enrichedIssues,
    };
    
    logger.info({ 
      requestId, 
      url, 
      issueCount: enrichedIssues.length,
      providersUsed,
      reportDir 
    }, 'Scan completed successfully');
    
    res.json(response);
    
  } catch (error) {
    logger.error({ requestId, error }, 'Scan failed');
    
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation error',
        message: 'Invalid request format',
        details: error.errors,
      });
    }
    
    res.status(500).json({
      error: 'Internal server error',
      message: 'An unexpected error occurred',
    });
  }
});

// Error handling middleware
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error({ error }, 'Unhandled error');
  
  res.status(500).json({
    error: 'Internal server error',
    message: 'An unexpected error occurred',
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not found',
    message: 'The requested endpoint does not exist',
  });
});

export default app;
