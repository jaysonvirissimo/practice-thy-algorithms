import { describe, expect, it } from 'vitest';
import rawProblems from '@shared/problems.json';
import { PROBLEMS, parseSignature } from './problems';
import { LANGUAGES, type RawEntry } from './types';

describe('parseSignature', () => {
  it('parses plain JavaScript, Ruby, and Python signatures', () => {
    expect(parseSignature('function findBill(billNumbers, sought)')).toEqual({
      functionName: 'findBill',
      argNames: ['billNumbers', 'sought'],
    });
    expect(parseSignature('def find_bill(bill_numbers, sought)')).toEqual({
      functionName: 'find_bill',
      argNames: ['bill_numbers', 'sought'],
    });
  });

  it('drops default values containing commas', () => {
    expect(
      parseSignature('function coinChange(amount, coins = [1, 5, 10, 25])').argNames,
    ).toEqual(['amount', 'coins']);
  });

  it('drops TypeScript annotations, optional markers, and typed defaults', () => {
    expect(
      parseSignature(
        'function tally(counts: Map<string, number[]>, limit?: number, coins: number[] = [1, 5]): number',
      ),
    ).toEqual({ functionName: 'tally', argNames: ['counts', 'limit', 'coins'] });
  });

  it('handles function-typed params and parenthesized return types', () => {
    expect(
      parseSignature(
        'function apply(head: ListNode | null, fn: (a: number, b: number) => number): (ListNode | null)',
      ).argNames,
    ).toEqual(['head', 'fn']);
  });

  it('handles an empty parameter list', () => {
    expect(parseSignature('function noop(): void').argNames).toEqual([]);
  });
});

describe('problems.json coding entries', () => {
  it('give every coding problem a signature and return type in every language', () => {
    for (const [key, raw] of Object.entries(rawProblems as Record<string, RawEntry>)) {
      if (raw.kind === 'analysis') continue;
      for (const lang of LANGUAGES) {
        expect(raw.functionSignatures[lang], `${key} ${lang} signature`).toBeTruthy();
        expect(raw.returnType[lang], `${key} ${lang} returnType`).toBeTruthy();
      }
    }
  });

  it('bind the same argument names in JavaScript and TypeScript', () => {
    for (const problem of PROBLEMS) {
      expect(problem.languages.typescript.functionName).toBe(
        problem.languages.javascript.functionName,
      );
      expect(problem.languages.typescript.argNames).toEqual(
        problem.languages.javascript.argNames,
      );
    }
  });
});
