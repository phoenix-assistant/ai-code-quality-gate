#!/usr/bin/env node
import { resolve } from 'path';
import { loadConfig } from './config.js';
import { scan, scanFile } from './scanner.js';
import { reportTerminal, reportJSON, reportGitHubAnnotations } from './reporters.js';
import { estimateReviewBurden } from './scoring.js';
import { DEFAULT_CONFIG } from './types.js';

const args = process.argv.slice(2);
const command = args[0];
const target = args[1];
const flags = args.slice(2);

function usage() {
  console.log(`
ai-quality-gate - Detect AI-generated code quality issues

Usage:
  ai-quality-gate check <dir>   Scan directory and report issues
  ai-quality-gate score <file>  Score a single file

Options:
  --format=terminal|json|github  Output format (default: terminal)
  --threshold=<n>                Score threshold 0-100 (default: 60)
  --help                         Show this help
`);
}

if (!command || command === '--help' || command === '-h') {
  usage();
  process.exit(0);
}

const format = flags.find(f => f.startsWith('--format='))?.split('=')[1] || 
  (process.env.GITHUB_ACTIONS ? 'github' : 'terminal');
const thresholdFlag = flags.find(f => f.startsWith('--threshold='))?.split('=')[1];

if (command === 'check') {
  const dir = resolve(target || '.');
  const config = loadConfig(dir);
  if (thresholdFlag) config.threshold = Number(thresholdFlag);

  const result = scan(dir, config);

  if (format === 'json') {
    console.log(reportJSON(result));
  } else if (format === 'github') {
    console.log(reportGitHubAnnotations(result));
    console.log(reportTerminal(result));
  } else {
    console.log(reportTerminal(result));
  }

  const burden = estimateReviewBurden(result.files);
  if (burden > 0) console.log(`⏱️  Estimated review burden: ${burden} minutes`);

  process.exit(result.passed ? 0 : 1);
} else if (command === 'score') {
  if (!target) { console.error('Usage: ai-quality-gate score <file>'); process.exit(1); }
  const config = loadConfig(resolve('.'));
  if (thresholdFlag) config.threshold = Number(thresholdFlag);

  const result = scanFile(resolve(target), config);
  console.log(`📄 ${result.file} — Score: ${result.score}/100`);
  for (const issue of result.issues) {
    const icon = issue.severity === 'error' ? '🔴' : issue.severity === 'warning' ? '🟡' : '🔵';
    console.log(`  ${icon} L${issue.line}: ${issue.message}`);
  }
  process.exit(result.score >= config.threshold ? 0 : 1);
} else {
  console.error(`Unknown command: ${command}`);
  usage();
  process.exit(1);
}
