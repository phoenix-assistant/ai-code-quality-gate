import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { Config, ScanResult, DetectorResult } from './types.js';
import { ALL_DETECTORS } from './detectors.js';
import { scoreFile } from './scoring.js';

function matchGlob(file: string, pattern: string): boolean {
  if (pattern.startsWith('**/*.')) {
    return file.endsWith(pattern.slice(4));
  }
  if (pattern.endsWith('/**')) {
    const prefix = pattern.slice(0, -3);
    return file.startsWith(prefix + '/') || file === prefix;
  }
  // e.g. 'node_modules/**' should match 'node_modules/foo.ts'
  if (pattern.includes('**')) {
    const prefix = pattern.split('**')[0];
    return file.startsWith(prefix);
  }
  return file.includes(pattern.replace(/\*/g, ''));
}

function walkDir(dir: string, base: string): string[] {
  const files: string[] = [];
  try {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        files.push(...walkDir(full, base));
      } else {
        files.push(relative(base, full));
      }
    }
  } catch { /* permission errors, etc */ }
  return files;
}

export function scan(dir: string, config: Config): ScanResult {
  const allFiles = walkDir(dir, dir);
  const filtered = allFiles.filter(f =>
    config.include.some(p => matchGlob(f, p)) &&
    !config.exclude.some(p => matchGlob(f, p))
  );

  const fileScores = filtered.map(file => {
    const content = readFileSync(join(dir, file), 'utf-8');
    const issues: DetectorResult[] = [];

    for (const [key, detector] of Object.entries(ALL_DETECTORS)) {
      if (config.detectors[key as keyof typeof config.detectors]) {
        issues.push(...detector(content, file));
      }
    }

    return scoreFile(file, issues);
  });

  const totalIssues = fileScores.reduce((s, f) => s + f.issues.length, 0);
  const overallScore = fileScores.length === 0 ? 100 :
    Math.round(fileScores.reduce((s, f) => s + f.score, 0) / fileScores.length);

  return {
    files: fileScores,
    overallScore,
    totalIssues,
    passed: overallScore >= config.threshold,
  };
}

export function scanFile(filePath: string, config: Config): ReturnType<typeof scoreFile> {
  const content = readFileSync(filePath, 'utf-8');
  const issues: DetectorResult[] = [];
  for (const [key, detector] of Object.entries(ALL_DETECTORS)) {
    if (config.detectors[key as keyof typeof config.detectors]) {
      issues.push(...detector(content, filePath));
    }
  }
  return scoreFile(filePath, issues);
}
