import { httpGet } from '../utils/http.js';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';
import { Issue, IssueImpact, PSIResponse } from '../types.js';

export async function scanPSI(
  url: string,
  strategy: "mobile" | "desktop"
): Promise<{ score?: number; issues: Issue[] }> {
  const psiUrl = new URL('https://www.googleapis.com/pagespeedonline/v5/runPagespeed');
  psiUrl.searchParams.set('url', url);
  psiUrl.searchParams.set('category', 'ACCESSIBILITY');
  psiUrl.searchParams.set('strategy', strategy.toUpperCase());
  
  if (config.PSI_API_KEY) {
    psiUrl.searchParams.set('key', config.PSI_API_KEY);
  }
  
  logger.info({ url, strategy }, 'Scanning with PageSpeed Insights');
  
  try {
    const response: PSIResponse = await httpGet(psiUrl.toString());
    
    const score = response.lighthouseResult.categories.accessibility.score;
    const issues: Issue[] = [];
    
    // Extract failed or not-applicable audits
    for (const [auditId, audit] of Object.entries(response.lighthouseResult.audits)) {
      if (audit.score === 0 || audit.scoreDisplayMode !== 'numeric') {
        const impact = mapPSIImpact(auditId, audit.score);
        
        const issue: Issue = {
          id: auditId,
          title: audit.title,
          description: audit.description,
          provider: 'psi',
          impact,
          elements: audit.details?.nodes?.map(node => ({
            selector: node.selector,
            snippet: node.snippet,
            path: node.path,
          })),
          docsUrl: `https://web.dev/lighthouse/${auditId}/`,
        };
        
        issues.push(issue);
      }
    }
    
    logger.info({ url, score, issueCount: issues.length }, 'PSI scan completed');
    
    return {
      score: score ? Math.round(score * 100) : undefined,
      issues,
    };
  } catch (error) {
    logger.error({ url, error }, 'PSI scan failed');
    throw new Error(`PSI scan failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function mapPSIImpact(auditId: string, score: number | null): IssueImpact {
  // Map Lighthouse audit IDs to impact levels
  const criticalAudits = [
    'color-contrast',
    'image-alt',
    'label',
    'link-name',
    'button-name',
    'html-has-lang',
    'html-lang-valid',
  ];
  
  const seriousAudits = [
    'heading-order',
    'list',
    'listitem',
    'definition-list',
    'dlitem',
    'frame-title',
    'video-caption',
    'audio-caption',
  ];
  
  if (criticalAudits.includes(auditId)) {
    return 'critical';
  }
  
  if (seriousAudits.includes(auditId)) {
    return 'serious';
  }
  
  // Default mapping based on score
  if (score === 0) {
    return 'serious';
  }
  
  return 'moderate';
}
