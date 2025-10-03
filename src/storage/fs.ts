import { promises as fs } from 'fs';
import path from 'path';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

export interface ReportPaths {
  dir: string;
  html: string;
  json: string;
  pdf?: string;
}

export async function createReportDirectory(): Promise<string> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const hostname = process.env.HOSTNAME || 'localhost';
  const dirName = `${timestamp}-${hostname}`;
  const reportDir = path.join(config.REPORT_BASE_DIR, dirName);
  
  await fs.mkdir(reportDir, { recursive: true });
  await fs.mkdir(path.join(reportDir, 'artifacts'), { recursive: true });
  
  logger.info({ reportDir }, 'Created report directory');
  
  return reportDir;
}

export async function saveReport(
  reportDir: string,
  filename: string,
  content: string | Buffer
): Promise<string> {
  const filePath = path.join(reportDir, filename);
  await fs.writeFile(filePath, content);
  
  logger.debug({ filePath }, 'Saved report file');
  
  return filePath;
}

export async function createLatestSymlink(reportDir: string): Promise<void> {
  const latestPath = path.join(config.REPORT_BASE_DIR, 'latest');
  
  try {
    // Remove existing symlink if it exists
    await fs.unlink(latestPath);
  } catch (error) {
    // Ignore if symlink doesn't exist
  }
  
  try {
    await fs.symlink(reportDir, latestPath);
    logger.debug({ latestPath, reportDir }, 'Created latest symlink');
  } catch (error) {
    logger.warn({ error }, 'Failed to create latest symlink');
  }
}

export function getRelativePath(absolutePath: string): string {
  const projectRoot = process.cwd();
  return path.relative(projectRoot, absolutePath);
}

