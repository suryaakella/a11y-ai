import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';
import { Issue, Priority } from '../types.js';

interface AIEnrichment {
  wcag?: string;
  whyItMatters?: string;
  remediation?: string[];
  codeSample?: string;
  priority?: Priority;
}

const AI_CACHE = new Map<string, AIEnrichment>();

const genAI = config.GOOGLE_AI_API_KEY ? new GoogleGenerativeAI(config.GOOGLE_AI_API_KEY) : null;

export async function enrichIssuesWithAI(issues: Issue[]): Promise<Issue[]> {
  if (!config.LLM_ENABLE || !genAI) {
    logger.info('LLM enrichment disabled or no API key');
    return issues;
  }
  
  logger.info({ count: issues.length }, 'Enriching issues with AI');
  
  const enrichedIssues: Issue[] = [];
  
  // Process issues in batches of 10
  for (let i = 0; i < issues.length; i += 10) {
    const batch = issues.slice(i, i + 10);
    const enrichedBatch = await enrichBatch(batch);
    enrichedIssues.push(...enrichedBatch);
  }
  
  logger.info({ 
    original: issues.length, 
    enriched: enrichedIssues.length 
  }, 'AI enrichment completed');
  
  return enrichedIssues;
}

async function enrichBatch(issues: Issue[]): Promise<Issue[]> {
  const enrichedIssues: Issue[] = [];
  
  for (const issue of issues) {
    const cacheKey = `${issue.id}-${issue.elements?.[0]?.selector || ''}`;
    
    let aiEnrichment: AIEnrichment;
    
    if (AI_CACHE.has(cacheKey)) {
      aiEnrichment = AI_CACHE.get(cacheKey)!;
      logger.debug({ issueId: issue.id }, 'Using cached AI enrichment');
    } else {
      try {
        aiEnrichment = await enrichSingleIssue(issue);
        AI_CACHE.set(cacheKey, aiEnrichment);
      } catch (error) {
        logger.warn({ issueId: issue.id, error }, 'Failed to enrich issue with AI');
        aiEnrichment = {};
      }
    }
    
    enrichedIssues.push({
      ...issue,
      ai: aiEnrichment,
    });
  }
  
  return enrichedIssues;
}

async function enrichSingleIssue(issue: Issue): Promise<AIEnrichment> {
  const prompt = `You are a senior accessibility engineer. For this accessibility issue, provide:
1. WCAG reference (e.g., "WCAG 2.1 - 1.1.1 Non-text Content (A)")
2. Why it matters (1-2 sentences)
3. 2-4 concrete remediation steps
4. A minimal code sample if applicable
5. Priority (P0/P1/P2)

Issue: ${issue.title}
Description: ${issue.description}
Impact: ${issue.impact}
Elements: ${issue.elements?.slice(0, 3).map(el => el.selector || el.snippet).join(', ') || 'N/A'}

Respond in JSON format:
{
  "wcag": "WCAG reference",
  "whyItMatters": "Why this matters",
  "remediation": ["step1", "step2", "step3"],
  "codeSample": "code example",
  "priority": "P0"
}`;
  
  try {
    const model = genAI!.getGenerativeModel({ model: 'gemini-pro' });
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const generatedText = response.text();
    
    logger.debug({ issueId: issue.id, generatedText }, 'Google AI response');
    
    return parseAIResponse(generatedText);
  } catch (error) {
    logger.warn({ issueId: issue.id, error }, 'Google AI API call failed, using fallback');
    
    // Fallback to rule-based enrichment
    return generateFallbackEnrichment(issue);
  }
}

function parseAIResponse(response: string): AIEnrichment {
  try {
    // Try to parse as JSON first
    const parsed = JSON.parse(response);
    return {
      wcag: parsed.wcag,
      whyItMatters: parsed.whyItMatters,
      remediation: parsed.remediation,
      codeSample: parsed.codeSample,
      priority: parsed.priority,
    };
  } catch {
    // Fallback to text parsing
    const lines = response.split('\n').filter(line => line.trim());
    
    return {
      wcag: extractField(lines, 'WCAG'),
      whyItMatters: extractField(lines, 'Why it matters'),
      remediation: extractList(lines, 'Remediation'),
      codeSample: extractField(lines, 'Code sample'),
      priority: extractField(lines, 'Priority') as Priority,
    };
  }
}

function extractField(lines: string[], fieldName: string): string | undefined {
  const line = lines.find(l => l.toLowerCase().includes(fieldName.toLowerCase()));
  if (!line) return undefined;
  
  const colonIndex = line.indexOf(':');
  if (colonIndex === -1) return undefined;
  
  return line.substring(colonIndex + 1).trim();
}

function extractList(lines: string[], fieldName: string): string[] | undefined {
  const startIndex = lines.findIndex(l => l.toLowerCase().includes(fieldName.toLowerCase()));
  if (startIndex === -1) return undefined;
  
  const listItems: string[] = [];
  for (let i = startIndex + 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.includes(':')) break;
    
    // Remove bullet points and numbering
    const cleanLine = line.replace(/^[\d\-\*\•]\s*/, '').trim();
    if (cleanLine) {
      listItems.push(cleanLine);
    }
  }
  
  return listItems.length > 0 ? listItems : undefined;
}

function generateFallbackEnrichment(issue: Issue): AIEnrichment {
  // Rule-based fallback enrichment
  const wcagMappings: Record<string, string> = {
    'color-contrast': 'WCAG 2.1 - 1.4.3 Contrast (Minimum) (AA)',
    'image-alt': 'WCAG 2.1 - 1.1.1 Non-text Content (A)',
    'label': 'WCAG 2.1 - 3.3.2 Labels or Instructions (A)',
    'link-name': 'WCAG 2.1 - 2.4.4 Link Purpose (In Context) (A)',
    'button-name': 'WCAG 2.1 - 4.1.2 Name, Role, Value (A)',
    'html-has-lang': 'WCAG 2.1 - 3.1.1 Language of Page (A)',
    'heading-order': 'WCAG 2.1 - 1.3.1 Info and Relationships (A)',
    'list': 'WCAG 2.1 - 1.3.1 Info and Relationships (A)',
    'frame-title': 'WCAG 2.1 - 4.1.2 Name, Role, Value (A)',
  };
  
  const priorityMappings: Record<string, Priority> = {
    'critical': 'P0',
    'serious': 'P1',
    'moderate': 'P2',
    'minor': 'P2',
    'unknown': 'P2',
  };
  
  const remediationTemplates: Record<string, string[]> = {
    'color-contrast': [
      'Increase color contrast ratio to at least 4.5:1 for normal text',
      'Use color contrast tools to verify compliance',
      'Consider using darker/lighter colors or adding borders'
    ],
    'image-alt': [
      'Add descriptive alt text to all images',
      'Use empty alt="" for decorative images',
      'Ensure alt text describes the image content and purpose'
    ],
    'label': [
      'Associate form controls with descriptive labels',
      'Use <label> elements or aria-label attributes',
      'Ensure labels are visible and descriptive'
    ],
    'link-name': [
      'Provide descriptive link text that indicates purpose',
      'Avoid generic text like "click here" or "read more"',
      'Use aria-label for icon-only links'
    ],
    'button-name': [
      'Provide accessible names for all buttons',
      'Use aria-label or aria-labelledby for icon buttons',
      'Ensure button text is descriptive and clear'
    ],
  };
  
  const wcag = wcagMappings[issue.id] || 'WCAG 2.1 - General accessibility guideline';
  const priority = priorityMappings[issue.impact] || 'P2';
  const remediation = remediationTemplates[issue.id] || [
    'Review the specific accessibility issue',
    'Consult WCAG guidelines for detailed requirements',
    'Test with assistive technologies',
    'Implement appropriate fixes based on the issue type'
  ];
  
  return {
    wcag,
    whyItMatters: `This issue affects users with disabilities and may prevent them from accessing content or functionality. ${issue.impact === 'critical' ? 'It blocks access to essential features.' : 'It reduces usability and accessibility.'}`,
    remediation,
    codeSample: generateCodeSample(issue),
    priority,
  };
}

function generateCodeSample(issue: Issue): string | undefined {
  const codeSamples: Record<string, string> = {
    'image-alt': '<img src="photo.jpg" alt="A person using a wheelchair accessing a building ramp">',
    'label': '<label for="email">Email Address</label>\n<input type="email" id="email" name="email">',
    'link-name': '<a href="/about">Learn more about our accessibility features</a>',
    'button-name': '<button aria-label="Close dialog">×</button>',
    'color-contrast': '/* Use high contrast colors */\ncolor: #000000;\nbackground-color: #ffffff;',
  };
  
  return codeSamples[issue.id];
}
