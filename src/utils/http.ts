import fetch from 'node-fetch';
import { logger } from './logger.js';

export interface HttpOptions {
  timeout?: number;
  headers?: Record<string, string>;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    public statusText: string,
    public url: string,
    message?: string
  ) {
    super(message || `HTTP ${status} ${statusText} for ${url}`);
  }
}

export async function httpRequest(
  url: string,
  options: HttpOptions = {}
): Promise<Response> {
  const { timeout = 30000, headers = {} } = options;
  
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  
  try {
    logger.debug({ url, timeout }, 'Making HTTP request');
    
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'a11y-ai/1.0.0',
        ...headers,
      },
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      throw new HttpError(
        response.status,
        response.statusText,
        url,
        `Request failed: ${response.status} ${response.statusText}`
      );
    }
    
    return response as any; // Type assertion for node-fetch compatibility
  } catch (error) {
    clearTimeout(timeoutId);
    
    if (error instanceof HttpError) {
      throw error;
    }
    
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`Request timeout after ${timeout}ms for ${url}`);
    }
    
    throw new Error(`HTTP request failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function httpGet(url: string, options: HttpOptions = {}): Promise<any> {
  const response = await httpRequest(url, { ...options, headers: { ...options.headers } });
  return response.json();
}

export async function httpPost(
  url: string,
  data: any,
  options: HttpOptions = {}
): Promise<any> {
  const response = await httpRequest(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    method: 'POST',
    body: JSON.stringify(data),
  } as any);
  
  return response.json();
}
