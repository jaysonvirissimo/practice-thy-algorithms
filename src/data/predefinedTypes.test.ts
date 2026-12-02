import { describe, expect, it } from 'vitest';
import { getProblem } from './problems';
import { isPredefinedType } from './predefinedTypes';
import type { Language } from './types';
import {
  detectCycle,
  dropFromEnd,
  reverseList,
} from '../runner/__fixtures__/problems';

const LANGUAGES: Language[] = ['javascript', 'ruby', 'python'];

describe('isPredefinedType', () => {
  it('is true for catalog types', () => {
    expect(isPredefinedType('ListNode')).toBe(true);
  });

  it('is false for primitive / composite type strings', () => {
    for (const t of [
      'integer',
      'string',
      'boolean',
      'array<integer>',
      'array<array<integer>>',
      'list<integer>',
    ]) {
      expect(isPredefinedType(t)).toBe(false);
    }
  });
});

describe('LangSpec.predefinedTypes detection', () => {
  it('flags ListNode for problems that pass or return one (all languages)', () => {
    for (const problem of [reverseList, dropFromEnd]) {
      for (const lang of LANGUAGES) {
        expect(problem.languages[lang].predefinedTypes).toContain('ListNode');
      }
    }
  });

  it('lists ListNode once when it is a param but not the return (cycle detection)', () => {
    for (const lang of LANGUAGES) {
      // ListNode param, boolean return → exactly one entry, no dupes.
      expect(detectCycle.languages[lang].predefinedTypes).toEqual(['ListNode']);
    }
  });

  it('is empty for primitive-only problems (contains_duplicate)', () => {
    const problem = getProblem('contains_duplicate');
    expect(problem).toBeDefined();
    for (const lang of LANGUAGES) {
      expect(problem!.languages[lang].predefinedTypes).toEqual([]);
    }
  });
});
