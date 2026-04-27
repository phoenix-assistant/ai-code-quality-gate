import { DetectorResult, FileScore } from './types.js';

/** Score a file based on detector results. 100 = perfect, 0 = terrible. */
export function scoreFile(file: string, issues: DetectorResult[]): FileScore {
  if (issues.length === 0) return { file, score: 100, issues };

  // Each issue's score represents penalty weight
  const totalPenalty = issues.reduce((sum, i) => sum + i.score, 0);
  const score = Math.max(0, 100 - totalPenalty);

  return { file, score, issues };
}

/** Estimate review burden: minutes a human would spend reviewing AI-generated issues */
export function estimateReviewBurden(results: FileScore[]): number {
  let minutes = 0;
  for (const f of results) {
    minutes += f.issues.filter(i => i.severity === 'error').length * 5;
    minutes += f.issues.filter(i => i.severity === 'warning').length * 2;
    minutes += f.issues.filter(i => i.severity === 'info').length * 0.5;
  }
  return Math.round(minutes);
}

/** Compute complexity-to-test ratio indicator */
export function complexityTestRatio(codeContent: string, testContent: string | null): number {
  const codeLines = codeContent.split('\n').filter(l => l.trim()).length;
  if (!testContent) return codeLines > 20 ? 0 : 50; // No tests = bad if substantial code
  const testLines = testContent.split('\n').filter(l => l.trim()).length;
  if (codeLines === 0) return 100;
  const ratio = testLines / codeLines;
  // Ideal: ~0.5-1.5 test lines per code line
  if (ratio >= 0.5) return 100;
  if (ratio >= 0.2) return 70;
  return 40;
}
