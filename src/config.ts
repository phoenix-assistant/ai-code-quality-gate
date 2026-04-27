import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { Config, DEFAULT_CONFIG } from './types.js';

export function loadConfig(dir: string): Config {
  const configPath = join(dir, '.ai-quality.yml');
  if (!existsSync(configPath)) return { ...DEFAULT_CONFIG };

  const raw = readFileSync(configPath, 'utf-8');
  const parsed = parseSimpleYaml(raw);
  return {
    threshold: parsed.threshold ?? DEFAULT_CONFIG.threshold,
    include: parsed.include ?? DEFAULT_CONFIG.include,
    exclude: parsed.exclude ?? DEFAULT_CONFIG.exclude,
    detectors: { ...DEFAULT_CONFIG.detectors, ...parsed.detectors },
  };
}

function parseSimpleYaml(content: string): Record<string, any> {
  const result: Record<string, any> = {};
  let currentKey = '';
  let currentObj: Record<string, any> | null = null;

  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    if (!line.startsWith(' ') && trimmed.endsWith(':') && !trimmed.includes(': ')) {
      currentKey = trimmed.slice(0, -1);
      currentObj = {};
      result[currentKey] = currentObj;
    } else if (line.startsWith('  ') && currentObj) {
      const match = trimmed.match(/^(\w+):\s*(.+)$/);
      if (match) currentObj[match[1]] = parseValue(match[2]);
    } else if (trimmed.startsWith('- ') && currentKey) {
      if (!Array.isArray(result[currentKey])) result[currentKey] = [];
      result[currentKey].push(trimmed.slice(2).trim().replace(/^['"]|['"]$/g, ''));
    } else {
      const match = trimmed.match(/^(\w+):\s*(.+)$/);
      if (match) {
        result[match[1]] = parseValue(match[2]);
        currentObj = null;
      }
    }
  }
  return result;
}

function parseValue(v: string): any {
  if (v === 'true') return true;
  if (v === 'false') return false;
  const n = Number(v);
  if (!isNaN(n)) return n;
  return v.replace(/^['"]|['"]$/g, '');
}
