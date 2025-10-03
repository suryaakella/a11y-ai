import { logger } from '../utils/logger.js';
import { Issue } from '../types.js';

export async function scanWAVE(url: string): Promise<{ issues: Issue[] }> {
  // WAVE provider disabled for simplicity
  logger.info({ url }, 'WAVE provider not available');
  throw new Error('WAVE provider not available');
}

