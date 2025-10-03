import { Issue, IssueImpact } from '../types.js';
import { logger } from '../utils/logger.js';

export async function scanDemo(url: string): Promise<{ score?: number; issues: Issue[] }> {
  logger.info({ url }, 'Running demo scan with mock data');
  
  // Simulate some processing time
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Mock accessibility issues for demonstration
  const mockIssues: Issue[] = [
    {
      id: 'color-contrast',
      title: 'Background and foreground colors do not have sufficient contrast ratio',
      description: 'Text that is not readable due to insufficient color contrast can cause problems for users with low vision.',
      provider: 'psi',
      impact: 'serious',
      elements: [
        {
          selector: '.hero-text',
          snippet: '<h1 class="hero-text" style="color: #999;">Welcome</h1>',
        }
      ],
      docsUrl: 'https://web.dev/lighthouse/color-contrast/',
    },
    {
      id: 'image-alt',
      title: 'Image elements do not have [alt] attributes',
      description: 'Informative elements should aim for short, descriptive alternate text.',
      provider: 'psi',
      impact: 'critical',
      elements: [
        {
          selector: 'img[src="hero.jpg"]',
          snippet: '<img src="hero.jpg">',
        }
      ],
      docsUrl: 'https://web.dev/lighthouse/image-alt/',
    },
    {
      id: 'link-name',
      title: 'Links do not have a discernible name',
      description: 'Link text (and alternate text for images, when used as links) that is discernible, unique, and focusable improves the navigation experience for screen reader users.',
      provider: 'psi',
      impact: 'serious',
      elements: [
        {
          selector: 'a[href="/about"]',
          snippet: '<a href="/about">Learn more</a>',
        }
      ],
      docsUrl: 'https://web.dev/lighthouse/link-name/',
    },
    {
      id: 'button-name',
      title: 'Buttons do not have an accessible name',
      description: 'When a button doesn\'t have an accessible name, screen readers announce it as "button", making it unusable for users who rely on screen readers.',
      provider: 'psi',
      impact: 'serious',
      elements: [
        {
          selector: 'button.submit-btn',
          snippet: '<button class="submit-btn">→</button>',
        }
      ],
      docsUrl: 'https://web.dev/lighthouse/button-name/',
    },
    {
      id: 'html-has-lang',
      title: 'Document doesn\'t have a <html> attribute with a valid value',
      description: 'If a page doesn\'t specify a lang attribute, a screen reader assumes that the page is in the default language that the user chose when setting up the screen reader.',
      provider: 'psi',
      impact: 'moderate',
      elements: [
        {
          selector: 'html',
          snippet: '<html>',
        }
      ],
      docsUrl: 'https://web.dev/lighthouse/html-has-lang/',
    }
  ];
  
  // Simulate a score based on the number of issues
  const score = Math.max(0, 100 - (mockIssues.length * 15));
  
  logger.info({ url, score, issueCount: mockIssues.length }, 'Demo scan completed');
  
  return {
    score,
    issues: mockIssues,
  };
}

