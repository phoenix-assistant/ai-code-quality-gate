import { describe, it, expect } from 'vitest';
import { detectRepetitiveStructure, detectOverCommenting, detectHallucinatedImports, detectCopyPastePatterns } from '../src/detectors.js';
import { scoreFile, estimateReviewBurden, complexityTestRatio } from '../src/scoring.js';
import { reportTerminal, reportJSON, reportGitHubAnnotations } from '../src/reporters.js';
import { loadConfig } from '../src/config.js';
import { scan } from '../src/scanner.js';
import { DEFAULT_CONFIG } from '../src/types.js';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';

describe('detectRepetitiveStructure', () => {
  it('flags repetitive sequential statements', () => {
    const code = Array(6).fill('  this.items.push(new Item("test", 123));').join('\n');
    const results = detectRepetitiveStructure(code, 'test.ts');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].detector).toBe('repetitive-structure');
  });

  it('passes clean code', () => {
    const code = `function add(a, b) { return a + b; }\nfunction multiply(a, b) { return a * b; }`;
    const results = detectRepetitiveStructure(code, 'test.ts');
    expect(results.length).toBe(0);
  });
});

describe('detectOverCommenting', () => {
  it('flags high comment ratio', () => {
    const code = `// Import the module\nimport x from 'y';\n// Define the variable\nconst a = 1;\n// Set the value\na = 2;\n// Return the result\nreturn a;\n// Export\nexport default a;\n// End of file`;
    const results = detectOverCommenting(code, 'test.ts');
    expect(results.some(r => r.detector === 'over-commenting')).toBe(true);
  });

  it('flags trivial comments', () => {
    const code = `// Import the module\nimport x from 'y';\nconst a = 1;\nconst b = 2;\nconst c = 3;\nconst d = 4;\nconst e = 5;\nconst f = 6;`;
    const results = detectOverCommenting(code, 'test.ts');
    expect(results.some(r => r.message.includes('Trivial'))).toBe(true);
  });

  it('passes well-commented code', () => {
    const code = `const a = 1;\nconst b = 2;\nfunction add() { return a + b; }\nconst c = add();\nconst d = c * 2;\nexport default d;`;
    const results = detectOverCommenting(code, 'test.ts');
    expect(results.length).toBe(0);
  });
});

describe('detectHallucinatedImports', () => {
  it('flags suspicious imports', () => {
    const code = `import { helper } from 'utils/helpers';\nimport { config } from 'config/settings';`;
    const results = detectHallucinatedImports(code, 'test.ts');
    expect(results.length).toBeGreaterThanOrEqual(2);
  });

  it('flags deep relative imports', () => {
    const code = `import { x } from '../../../../../../../../utils';`;
    const results = detectHallucinatedImports(code, 'test.ts');
    expect(results.some(r => r.message.includes('Deep relative'))).toBe(true);
  });

  it('passes normal imports', () => {
    const code = `import { readFileSync } from 'fs';\nimport path from 'path';`;
    const results = detectHallucinatedImports(code, 'test.ts');
    expect(results.length).toBe(0);
  });
});

describe('detectCopyPastePatterns', () => {
  it('flags TODO clusters', () => {
    const code = `// TODO: implement this\nconst a = 1;\n// TODO: fix later\nconst b = 2;\n// FIXME: broken\nconst c = 3;`;
    const results = detectCopyPastePatterns(code, 'test.ts');
    expect(results.some(r => r.message.includes('TODO'))).toBe(true);
  });

  it('flags duplicated blocks', () => {
    const block = `  const result = await fetch(url);\n  const data = await result.json();\n  return data.items.map(i => i.name);`;
    const code = `${block}\n\nfunction other() {\n${block}\n}`;
    const results = detectCopyPastePatterns(code, 'test.ts');
    expect(results.some(r => r.message.includes('Duplicated'))).toBe(true);
  });
});

describe('scoring', () => {
  it('returns 100 for no issues', () => {
    const result = scoreFile('clean.ts', []);
    expect(result.score).toBe(100);
  });

  it('reduces score based on issue penalties', () => {
    const issues = [
      { detector: 'test', file: 'f.ts', line: 1, message: 'x', severity: 'warning' as const, score: 20 },
      { detector: 'test', file: 'f.ts', line: 2, message: 'y', severity: 'error' as const, score: 30 },
    ];
    const result = scoreFile('f.ts', issues);
    expect(result.score).toBe(50);
  });

  it('clamps score to 0', () => {
    const issues = Array(10).fill({ detector: 'x', file: 'f.ts', line: 1, message: 'x', severity: 'error' as const, score: 20 });
    const result = scoreFile('f.ts', issues);
    expect(result.score).toBe(0);
  });

  it('estimates review burden', () => {
    const files = [scoreFile('f.ts', [
      { detector: 'x', file: 'f.ts', line: 1, message: 'x', severity: 'error' as const, score: 10 },
      { detector: 'x', file: 'f.ts', line: 2, message: 'x', severity: 'warning' as const, score: 10 },
    ])];
    expect(estimateReviewBurden(files)).toBe(7); // 5 + 2
  });

  it('computes complexity-test ratio', () => {
    expect(complexityTestRatio('a\nb\nc\nd\ne\nf\ng\nh\ni\nj\nk\nl\nm\nn\no\np\nq\nr\ns\nt\nu', null)).toBe(0);
    expect(complexityTestRatio('a\nb', 'test1\ntest2')).toBe(100);
  });
});

describe('reporters', () => {
  const result = { files: [{ file: 'test.ts', score: 70, issues: [{ detector: 'test', file: 'test.ts', line: 5, message: 'Issue found', severity: 'warning' as const, score: 10 }] }], overallScore: 70, totalIssues: 1, passed: true };

  it('terminal format includes score', () => {
    expect(reportTerminal(result)).toContain('70/100');
  });

  it('JSON format is valid', () => {
    expect(JSON.parse(reportJSON(result))).toHaveProperty('overallScore', 70);
  });

  it('GitHub annotations format', () => {
    const output = reportGitHubAnnotations(result);
    expect(output).toContain('::warning file=test.ts,line=5::');
  });
});

describe('scanner integration', () => {
  const tmpDir = join('/tmp', 'ai-quality-gate-test');

  it('scans a directory and returns results', () => {
    mkdirSync(tmpDir, { recursive: true });
    writeFileSync(join(tmpDir, 'good.ts'), 'export function add(a: number, b: number) { return a + b; }\n');
    writeFileSync(join(tmpDir, 'bad.ts'), `// Import the helpers\nimport { x } from 'utils/helpers';\n// TODO: fix\n// TODO: implement\n// TODO: refactor\nconst a = 1;\nconst b = 2;\nconst c = 3;\nconst d = 4;\nconst e = 5;\nconst f = 6;\n`);

    const result = scan(tmpDir, DEFAULT_CONFIG);
    expect(result.files.length).toBe(2);
    expect(result.totalIssues).toBeGreaterThan(0);
    expect(typeof result.overallScore).toBe('number');

    rmSync(tmpDir, { recursive: true });
  });
});

describe('config', () => {
  it('returns defaults when no config file', () => {
    const config = loadConfig('/tmp/nonexistent-dir-xyz');
    expect(config.threshold).toBe(60);
  });
});
