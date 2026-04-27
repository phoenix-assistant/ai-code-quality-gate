import { DetectorResult } from './types.js';

type Detector = (content: string, file: string) => DetectorResult[];

/** Detect repetitive code structures (AI tends to generate cookie-cutter blocks) */
export const detectRepetitiveStructure: Detector = (content, file) => {
  const results: DetectorResult[] = [];
  const lines = content.split('\n');

  // Find consecutive similar blocks (functions/methods with near-identical structure)
  const blockStarts: { line: number; sig: string }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s*(export\s+)?(async\s+)?function\s+\w+|^\s*(public|private|protected)?\s*(async\s+)?\w+\s*\(|^\s*const\s+\w+\s*=\s*(async\s+)?\(/);
    if (m) {
      // Normalize: strip names, keep structure
      const sig = lines.slice(i, Math.min(i + 10, lines.length))
        .map(l => l.replace(/\w+/g, '_').replace(/\s+/g, ''))
        .join('');
      blockStarts.push({ line: i + 1, sig });
    }
  }

  for (let i = 1; i < blockStarts.length; i++) {
    if (blockStarts[i].sig === blockStarts[i - 1].sig) {
      results.push({
        detector: 'repetitive-structure',
        file,
        line: blockStarts[i].line,
        message: 'Repetitive code structure detected — likely AI-generated boilerplate',
        severity: 'warning',
        score: 15,
      });
    }
  }

  // Detect repetitive sequential statements (e.g., 5+ similar assignments)
  let streak = 0;
  let lastPattern = '';
  for (let i = 0; i < lines.length; i++) {
    const normalized = lines[i].trim().replace(/["'][^"']*["']/g, 'STR').replace(/\d+/g, 'NUM').replace(/\w+/g, 'ID');
    if (normalized === lastPattern && normalized.length > 5) {
      streak++;
      if (streak === 4) {
        results.push({
          detector: 'repetitive-structure',
          file,
          line: i + 1,
          message: `${streak + 1}+ repetitive statements in sequence`,
          severity: 'warning',
          score: 20,
        });
      }
    } else {
      streak = 0;
    }
    lastPattern = normalized;
  }

  return results;
};

/** Detect over-commenting (AI often adds obvious comments on every line) */
export const detectOverCommenting: Detector = (content, file) => {
  const results: DetectorResult[] = [];
  const lines = content.split('\n');
  const codeLines = lines.filter(l => l.trim() && !l.trim().startsWith('//') && !l.trim().startsWith('#') && !l.trim().startsWith('*') && !l.trim().startsWith('/*'));
  const commentLines = lines.filter(l => l.trim().startsWith('//') || l.trim().startsWith('#'));

  if (codeLines.length > 5) {
    const ratio = commentLines.length / codeLines.length;
    if (ratio > 0.5) {
      results.push({
        detector: 'over-commenting',
        file,
        line: 1,
        message: `Comment-to-code ratio ${(ratio * 100).toFixed(0)}% — likely AI-generated verbose comments`,
        severity: ratio > 0.8 ? 'error' : 'warning',
        score: ratio > 0.8 ? 10 : 25,
      });
    }
  }

  // Detect obvious/trivial comments
  const trivialPatterns = [
    /\/\/\s*(set|get|return|import|export|define|create|initialize|declare)\s+(the\s+)?\w+/i,
    /\/\/\s*(this|the)\s+(function|method|variable|class|module)\s/i,
    /\/\/\s*\w+\s+is\s+(a|an|the)\s+/i,
  ];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (trivialPatterns.some(p => p.test(line))) {
      results.push({
        detector: 'over-commenting',
        file,
        line: i + 1,
        message: 'Trivial/obvious comment — adds no value',
        severity: 'info',
        score: 5,
      });
    }
  }

  return results;
};

/** Detect hallucinated imports (imports that don't resolve) */
export const detectHallucinatedImports: Detector = (content, file) => {
  const results: DetectorResult[] = [];
  const lines = content.split('\n');

  // Known hallucinated packages AI frequently invents
  const suspicious = [
    'utils/helpers', 'common/utils', 'shared/types', 'lib/helpers',
    '@types/custom', 'config/settings', 'helpers/index',
  ];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const importMatch = line.match(/(?:from|require\s*\()\s*['"]([^'"]+)['"]/) || line.match(/^import\s+['"]([^'"]+)['"]/);
    if (!importMatch) continue;
    const mod = importMatch[1];

    if (suspicious.some(s => mod.includes(s))) {
      results.push({
        detector: 'hallucinated-import',
        file,
        line: i + 1,
        message: `Possibly hallucinated import: "${mod}"`,
        severity: 'warning',
        score: 20,
      });
    }

    // Detect relative imports with suspicious depth
    if (mod.startsWith('.') && (mod.match(/\.\.\//g) || []).length >= 4) {
      results.push({
        detector: 'hallucinated-import',
        file,
        line: i + 1,
        message: `Deep relative import (4+ levels): "${mod}" — may be hallucinated`,
        severity: 'warning',
        score: 15,
      });
    }
  }

  return results;
};

/** Detect copy-paste patterns (duplicated blocks, magic numbers, inconsistent naming) */
export const detectCopyPastePatterns: Detector = (content, file) => {
  const results: DetectorResult[] = [];
  const lines = content.split('\n');

  // Detect TODO/FIXME clusters (AI leaves placeholder TODOs)
  let todoCount = 0;
  for (let i = 0; i < lines.length; i++) {
    if (/\/\/\s*(TODO|FIXME|HACK|XXX)/i.test(lines[i])) todoCount++;
  }
  if (todoCount >= 3) {
    results.push({
      detector: 'copy-paste',
      file,
      line: 1,
      message: `${todoCount} TODO/FIXME markers — AI-generated placeholder code`,
      severity: 'warning',
      score: 20,
    });
  }

  // Detect duplicated string blocks (3+ line sequences that repeat)
  const windowSize = 3;
  const seen = new Map<string, number>();
  for (let i = 0; i <= lines.length - windowSize; i++) {
    const block = lines.slice(i, i + windowSize).map(l => l.trim()).join('\n');
    if (block.replace(/\s/g, '').length < 30) continue;
    const prev = seen.get(block);
    if (prev !== undefined) {
      results.push({
        detector: 'copy-paste',
        file,
        line: i + 1,
        message: `Duplicated code block (first seen at line ${prev + 1})`,
        severity: 'warning',
        score: 20,
      });
    } else {
      seen.set(block, i);
    }
  }

  return results;
};

export const ALL_DETECTORS = {
  repetitiveStructure: detectRepetitiveStructure,
  overCommenting: detectOverCommenting,
  hallucinatedImports: detectHallucinatedImports,
  copyPastePatterns: detectCopyPastePatterns,
};
