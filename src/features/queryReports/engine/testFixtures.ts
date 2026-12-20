// Test-only helpers: builds the engine's Data Dictionary from the seed file and the prototype overrides,
// exactly as qr_app holds them. Not imported by app code.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildDictionary, type Dictionary, type DictionarySeed } from './dictionary';
import { expandOverrides, type OverridesFile } from './dictionaryOverrides';
import overridesFile from '../data/dictionaryOverrides.json';
import mirroredFile from '../data/mirroredTables.json';

let cached: Dictionary | null = null;

export function loadTestDictionary(): Dictionary {
  if (!cached) {
    const seedPath = resolve(process.cwd(), 'docs/query-reports/data/data-dictionary-seed-system.json');
    const seed = JSON.parse(readFileSync(seedPath, 'utf8')) as DictionarySeed;
    cached = buildDictionary(seed, expandOverrides(overridesFile as unknown as OverridesFile), mirroredFile.tables);
  }
  return cached;
}
