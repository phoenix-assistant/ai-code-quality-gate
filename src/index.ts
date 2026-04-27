export { scan, scanFile } from './scanner.js';
export { loadConfig } from './config.js';
export { scoreFile, estimateReviewBurden, complexityTestRatio } from './scoring.js';
export { reportTerminal, reportJSON, reportGitHubAnnotations } from './reporters.js';
export { ALL_DETECTORS } from './detectors.js';
export type { Config, DetectorResult, FileScore, ScanResult } from './types.js';
export { DEFAULT_CONFIG } from './types.js';
