export type Provider = "psi" | "wave" | "demo";

export type IssueImpact = "critical" | "serious" | "moderate" | "minor" | "unknown";
export type Priority = "P0" | "P1" | "P2";

export interface IssueNodeRef {
  selector?: string;
  snippet?: string;    // short HTML snippet if available
  path?: string;       // audit path pointer if provided
}

export interface Issue {
  id: string;                   // provider audit id (e.g., 'image-alt')
  title: string;
  description?: string;
  provider: Provider;
  impact: IssueImpact;          // best-effort mapping
  elements?: IssueNodeRef[];    // nodes or selectors
  docsUrl?: string;             // provider docs link if available
  // AI-enriched (optional):
  ai?: {
    wcag?: string;              // e.g., "WCAG 2.1 - 1.1.1 Non-text Content (A)"
    whyItMatters?: string;
    remediation?: string[];     // step-by-step fixes
    codeSample?: string;        // minimal HTML/CSS/ARIA snippet
    priority?: Priority;
  };
}

export interface ScanRequest {
  url: string;
  strategy?: "mobile" | "desktop";
  providers?: Provider[];
  ai?: {
    enabled?: boolean;
    model?: string;
  };
}

export interface ScanResponse {
  url: string;
  summary: {
    score?: number;
    issues: {
      total: number;
      p0: number;
      p1: number;
      p2: number;
    };
  };
  providersUsed: string[];
  reportPaths: {
    html: string;
    json: string;
    pdf?: string;
    dir: string;
  };
  issues: Issue[];
}

export interface HealthResponse {
  ok: boolean;
  uptime: number;
  version: string;
}

export interface PSIResponse {
  lighthouseResult: {
    categories: {
      accessibility: {
        score: number | null;
      };
    };
    audits: Record<string, {
      id: string;
      title: string;
      description: string;
      score: number | null;
      scoreDisplayMode: string;
      details?: {
        nodes?: Array<{
          selector?: string;
          snippet?: string;
          path?: string;
        }>;
      };
    }>;
  };
}

export interface WAVEResponse {
  status: {
    success: boolean;
    httpstatuscode: number;
  };
  categories: {
    error: Array<{
      id: string;
      description: string;
      count: number;
      items: Array<{
        selector?: string;
        snippet?: string;
      }>;
    }>;
    contrast: Array<{
      id: string;
      description: string;
      count: number;
      items: Array<{
        selector?: string;
        snippet?: string;
      }>;
    }>;
    alert: Array<{
      id: string;
      description: string;
      count: number;
      items: Array<{
        selector?: string;
        snippet?: string;
      }>;
    }>;
  };
}
