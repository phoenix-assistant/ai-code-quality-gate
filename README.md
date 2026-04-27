# AI Code Quality Gate

[![npm version](https://img.shields.io/npm/v/@phoenixaihub/ai-code-quality-gate)](https://www.npmjs.com/package/@phoenixaihub/ai-code-quality-gate)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

> CI/pre-commit tool that detects and scores AI-generated code quality patterns. Zero dependencies, zero config, instant feedback.

AI coding assistants produce code fast — but that code often has telltale quality issues: verbose comments, hallucinated imports, repetitive boilerplate, and copy-paste patterns. This tool catches them before they hit production.

## What It Detects

| Detector | What It Catches |
|----------|----------------|
| **Repetitive Structure** | Cookie-cutter functions, repetitive sequential statements |
| **Over-Commenting** | High comment-to-code ratio, trivial/obvious comments |
| **Hallucinated Imports** | Suspicious module paths, deeply nested relative imports |
| **Copy-Paste Patterns** | TODO clusters, duplicated code blocks |

## Install

```bash
npm install -g @phoenixaihub/ai-code-quality-gate
# or
npx @phoenixaihub/ai-code-quality-gate check .
```

## CLI Usage

```bash
# Scan a directory
ai-quality-gate check ./src

# Score a single file
ai-quality-gate score ./src/index.ts

# JSON output
ai-quality-gate check . --format=json

# Custom threshold
ai-quality-gate check . --threshold=80
```

## GitHub Action (Zero Config)

```yaml
name: AI Code Quality
on: [push, pull_request]

jobs:
  quality-gate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: phoenix-assistant/ai-code-quality-gate@v1
        with:
          threshold: 60
```

The action auto-detects GitHub Actions and produces native annotations on your PR.

## Pre-Commit Hook

Add to your `package.json`:

```json
{
  "scripts": {
    "pre-commit": "ai-quality-gate check ./src --threshold=60"
  }
}
```

Or with [husky](https://typicode.github.io/husky/):

```bash
npx husky add .husky/pre-commit "npx ai-quality-gate check ./src"
```

## Configuration

Create `.ai-quality.yml` in your project root:

```yaml
threshold: 70
include:
  - '**/*.ts'
  - '**/*.js'
exclude:
  - 'node_modules/**'
  - 'dist/**'
  - 'generated/**'
detectors:
  repetitiveStructure: true
  overCommenting: true
  hallucinatedImports: true
  copyPastePatterns: true
```

## Programmatic API

```typescript
import { scan, loadConfig } from '@phoenixaihub/ai-code-quality-gate';

const config = loadConfig('./my-project');
const result = scan('./my-project', config);

console.log(result.overallScore); // 0-100
console.log(result.passed);       // boolean
console.log(result.totalIssues);  // number
```

## Scoring

Each file starts at 100 and loses points per issue found. The overall project score is the average of all file scores.

| Severity | Typical Penalty | Review Burden |
|----------|----------------|---------------|
| Error | 10-30 points | ~5 min each |
| Warning | 5-20 points | ~2 min each |
| Info | 5 points | ~30 sec each |

Exit code is `0` if score ≥ threshold, `1` otherwise.

## Output Formats

- **terminal** — Human-readable with emoji indicators (default)
- **json** — Machine-readable for pipelines
- **github** — GitHub Actions annotations (auto-detected in CI)

## Philosophy

This tool is **heuristic-based, not LLM-based**. It uses regex patterns and structural analysis to detect common AI code generation antipatterns. Fast, deterministic, zero API calls.

## License

MIT
