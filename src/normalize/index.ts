import { Issue, IssueImpact, Priority } from '../types.js';
import { logger } from '../utils/logger.js';

export interface NormalizedResult {
  issues: Issue[];
  summary: {
    total: number;
    p0: number;
    p1: number;
    p2: number;
  };
}

export function normalizeIssues(issues: Issue[]): NormalizedResult {
  logger.debug({ count: issues.length }, 'Normalizing issues');
  
  // Create a map to deduplicate issues
  const issueMap = new Map<string, Issue>();
  
  for (const issue of issues) {
    const key = createIssueKey(issue);
    const existing = issueMap.get(key);
    
    if (existing) {
      // Merge with existing issue, keeping the highest impact
      const merged = mergeIssues(existing, issue);
      issueMap.set(key, merged);
    } else {
      issueMap.set(key, issue);
    }
  }
  
  const normalizedIssues = Array.from(issueMap.values());
  
  // Calculate summary counts
  const summary = calculateSummary(normalizedIssues);
  
  logger.info({ 
    original: issues.length, 
    normalized: normalizedIssues.length,
    summary 
  }, 'Issues normalized');
  
  return {
    issues: normalizedIssues,
    summary,
  };
}

function createIssueKey(issue: Issue): string {
  // Create a key for deduplication based on id and selector
  const selector = issue.elements?.[0]?.selector || '';
  return `${issue.id}|${selector.toLowerCase()}`;
}

function mergeIssues(existing: Issue, newIssue: Issue): Issue {
  // Keep the issue with higher impact
  const impactOrder: IssueImpact[] = ['critical', 'serious', 'moderate', 'minor', 'unknown'];
  const existingImpactIndex = impactOrder.indexOf(existing.impact);
  const newImpactIndex = impactOrder.indexOf(newIssue.impact);
  
  const higherImpact = newImpactIndex < existingImpactIndex ? newIssue.impact : existing.impact;
  
  // Merge elements arrays
  const mergedElements = [
    ...(existing.elements || []),
    ...(newIssue.elements || [])
  ].filter((element, index, array) => 
    array.findIndex(e => e.selector === element.selector) === index
  );
  
  return {
    ...existing,
    impact: higherImpact,
    elements: mergedElements,
    // Keep the more detailed description
    description: newIssue.description && newIssue.description.length > (existing.description?.length || 0) 
      ? newIssue.description 
      : existing.description,
  };
}

function calculateSummary(issues: Issue[]): { total: number; p0: number; p1: number; p2: number } {
  const summary = {
    total: issues.length,
    p0: 0,
    p1: 0,
    p2: 0,
  };
  
  for (const issue of issues) {
    const priority = mapImpactToPriority(issue.impact);
    
    switch (priority) {
      case 'P0':
        summary.p0++;
        break;
      case 'P1':
        summary.p1++;
        break;
      case 'P2':
        summary.p2++;
        break;
    }
  }
  
  return summary;
}

function mapImpactToPriority(impact: IssueImpact): Priority {
  switch (impact) {
    case 'critical':
      return 'P0';
    case 'serious':
      return 'P1';
    case 'moderate':
    case 'minor':
    case 'unknown':
      return 'P2';
    default:
      return 'P2';
  }
}

