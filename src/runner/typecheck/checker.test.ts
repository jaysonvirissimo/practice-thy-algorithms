import { describe, it, expect, beforeAll } from 'vitest';
import { createChecker, PREDEFINED_SOURCE, type Checker } from './checker';
import { LIB_FILES } from './libs';
import { PROBLEMS, getProblem } from '../../data/problems';
import { PREDEFINED_TYPES } from '../../data/predefinedTypes';
import { reverseList } from '../__fixtures__/problems';

// Annotated reference solutions, one per problem in shared/problems.json. Each
// must type-check clean against the problem's TypeScript signature.
const TS_SOLUTIONS: Record<string, string> = {
  contains_duplicate: `function containsDuplicate(nums: number[]): boolean {
  const seen = new Set<number>();
  for (const n of nums) { if (seen.has(n)) return true; seen.add(n); }
  return false;
}`,
  array_intersection: `function intersectAccounts(firstRoll: number[], secondRoll: number[]): number[] {
  const second = new Set(secondRoll);
  const added = new Set<number>();
  const result: number[] = [];
  for (const n of firstRoll) {
    if (second.has(n) && !added.has(n)) { added.add(n); result.push(n); }
  }
  return result;
}`,
  missing_alphabet_letter: `function missingSeal(marks: string): string {
  for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
    if (!marks.includes(letter)) return letter;
  }
  return '';
}`,
  first_unique_character: `function firstLoneUnderwriter(marks: string): string {
  const counts = new Map<string, number>();
  for (const ch of marks) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  for (const ch of marks) if (counts.get(ch) === 1) return ch;
  return '';
}`,
  augsburg_bill_index: `function findBill(billNumbers: number[], sought: number): number {
  let lo = 0, hi = billNumbers.length - 1;
  while (lo <= hi) {
    const mid = lo + ((hi - lo) >> 1);
    if (billNumbers[mid] === sought) return mid;
    if (billNumbers[mid] < sought) lo = mid + 1; else hi = mid - 1;
  }
  return -1;
}`,
  greatest_balance: `function greatestBalance(balances: number[]): number {
  return balances.reduce((best, b) => Math.max(best, b));
}`,
  swift_seizure: `function hasSeizure(manifest: string): boolean {
  return [...manifest].some((letter) => letter === 'X');
}`,
};

const INVOICE_SIGNATURE = 'function containsDuplicate(nums: number[]): boolean';

let checker: Checker;
beforeAll(() => {
  checker = createChecker(LIB_FILES);
});

function signatureOf(key: string): string {
  const problem = getProblem(key);
  if (!problem) throw new Error(`missing problem ${key}`);
  return problem.languages.typescript.signature;
}

describe('checker libs', () => {
  it('ships every lib that ES2023 references, and no DOM', () => {
    const missing: string[] = [];
    for (const text of Object.values(LIB_FILES)) {
      for (const [, ref] of text.matchAll(/\/\/\/ <reference lib="([^"]+)"/g)) {
        if (!(`lib.${ref}.d.ts` in LIB_FILES)) missing.push(ref);
      }
    }
    expect(missing).toEqual([]);
    expect(LIB_FILES).toHaveProperty(['lib.es2023.d.ts']);
    expect(Object.keys(LIB_FILES).some((n) => n.includes('dom'))).toBe(false);
  });
});

describe('createChecker', () => {
  it('has a TypeScript reference solution for every problem', () => {
    expect(Object.keys(TS_SOLUTIONS).sort()).toEqual(
      PROBLEMS.map((p) => p.key).sort(),
    );
  });

  for (const [key, code] of Object.entries(TS_SOLUTIONS)) {
    it(`${key}: the reference solution is clean`, () => {
      expect(checker.check(code, signatureOf(key))).toEqual([]);
    });
  }

  it('reports a type error on the line it occurs', () => {
    const code = `function containsDuplicate(nums: number[]): boolean {
  const count: number = 'many';
  return count > 1;
}`;
    const diags = checker.check(code, INVOICE_SIGNATURE);
    expect(diags).toHaveLength(1);
    expect(diags[0].line).toBe(2);
    expect(diags[0].severity).toBe('error');
    expect(diags[0].message).toContain("Type 'string' is not assignable to type 'number'");
    expect(code.slice(diags[0].from, diags[0].to)).toBe('count');
  });

  it('reports a solution whose types drift from the signature', () => {
    const code = `function containsDuplicate(nums: string): boolean {
  return new Set(nums).size !== nums.length;
}`;
    const diags = checker.check(code, INVOICE_SIGNATURE);
    expect(diags).toHaveLength(1);
    expect(diags[0].message).toContain(
      `containsDuplicate doesn't match the expected signature \`${INVOICE_SIGNATURE}\``,
    );
    expect(code.slice(diags[0].from, diags[0].to)).toBe('containsDuplicate');
  });

  it('leaves a missing function to the harness', () => {
    expect(checker.check('const x: number = 1;', INVOICE_SIGNATURE)).toEqual([]);
  });

  it('reports a syntax error once', () => {
    const diags = checker.check(
      'function containsDuplicate(nums: number[] {\n  return false;\n}',
      INVOICE_SIGNATURE,
    );
    expect(diags.length).toBeGreaterThan(0);
    expect(diags.every((d) => !d.message.includes("doesn't match"))).toBe(true);
  });

  it('flags the empty seed for its missing return', () => {
    const seed = getProblem('contains_duplicate')!.languages.typescript.signatureTemplate;
    const diags = checker.check(seed, INVOICE_SIGNATURE);
    expect(diags).toHaveLength(1);
    expect(diags[0].message).toContain('must return a value');
  });

  it('accepts console, rejects DOM globals', () => {
    const code = `function containsDuplicate(nums: number[]): boolean {
  console.log('checking', nums.length);
  return document.title === '';
}`;
    const diags = checker.check(code, INVOICE_SIGNATURE);
    expect(diags).toHaveLength(1);
    expect(diags[0].message).toContain("Cannot find name 'document'");
  });

  it('knows the predefined ListNode', () => {
    const code = `function reverseList(head: ListNode | null): ListNode | null {
  let prev: ListNode | null = null;
  let cur = head;
  while (cur) { const n: ListNode | null = cur.next; cur.next = prev; prev = cur; cur = n; }
  return prev;
}`;
    expect(checker.check(code, reverseList.languages.typescript.signature)).toEqual([]);
    expect(
      checker.check(
        'function reverseList(head: ListNode | null): ListNode | null { return head?.val ?? null; }',
        reverseList.languages.typescript.signature,
      ),
    ).toHaveLength(1);
  });

  it('builds the predefined file from the catalog TypeScript text', () => {
    for (const t of Object.values(PREDEFINED_TYPES)) {
      expect(PREDEFINED_SOURCE).toContain(t.typescript);
    }
  });
});
