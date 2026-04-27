// Types for AI Code Quality Gate

export interface DetectorResult {
  detector: string;
  file: string;
  line: number;
  message: string;
  severity: 'error' | 'warning' | 'info';
  score: number; // 0-100, lower = worse
}

export interface FileScore {
  file: string;
  score: number;
  issues: DetectorResult[];
}

export interface ScanResult {
  files: FileScore[];
  overallScore: number;
  totalIssues: number;
  passed: boolean;
}

export interface Config {
  threshold: number;
  include: string[];
  exclude: string[];
  detectors: {
    repetitiveStructure: boolean;
    overCommenting: boolean;
    hallucinatedImports: boolean;
    copyPastePatterns: boolean;
  };
}

export const DEFAULT_CONFIG: Config = {
  threshold: 60,
  include: ['**/*.ts', '**/*.js', '**/*.tsx', '**/*.jsx', '**/*.py'],
  exclude: ['node_modules/**', 'dist/**', 'build/**', '.git/**', 'vendor/**'],
  detectors: {
    repetitiveStructure: true,
    overCommenting: true,
    hallucinatedImports: true,
    copyPastePatterns: true,
  },
};
