import { ScanResult, FileScore } from './types.js';

export function reportTerminal(result: ScanResult): string {
  const lines: string[] = [];
  lines.push(`\n🔍 AI Code Quality Gate — Score: ${result.overallScore}/100 ${result.passed ? '✅ PASSED' : '❌ FAILED'}\n`);

  for (const f of result.files) {
    if (f.issues.length === 0) continue;
    lines.push(`  📄 ${f.file} (score: ${f.score})`);
    for (const issue of f.issues) {
      const icon = issue.severity === 'error' ? '🔴' : issue.severity === 'warning' ? '🟡' : '🔵';
      lines.push(`    ${icon} L${issue.line}: ${issue.message} [${issue.detector}]`);
    }
  }

  lines.push(`\n  Total issues: ${result.totalIssues} | Threshold: passed=${result.passed}\n`);
  return lines.join('\n');
}

export function reportJSON(result: ScanResult): string {
  return JSON.stringify(result, null, 2);
}

export function reportGitHubAnnotations(result: ScanResult): string {
  const lines: string[] = [];
  for (const f of result.files) {
    for (const issue of f.issues) {
      const level = issue.severity === 'error' ? 'error' : issue.severity === 'warning' ? 'warning' : 'notice';
      lines.push(`::${level} file=${issue.file},line=${issue.line}::${issue.message} [${issue.detector}]`);
    }
  }
  return lines.join('\n');
}
