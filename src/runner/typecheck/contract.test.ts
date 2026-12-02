import { describe, it, expect } from 'vitest';
import { contractSource } from './contract';

describe('contractSource', () => {
  it.each([
    [
      'function containsDuplicate(nums: number[]): boolean',
      'const __ptapContract: (nums: number[]) => boolean = containsDuplicate;\n',
    ],
    [
      'function findBill(billNumbers: number[], sought: number): number',
      'const __ptapContract: (billNumbers: number[], sought: number) => number = findBill;\n',
    ],
    [
      'function reverseList(head: ListNode | null): ListNode | null',
      'const __ptapContract: (head: ListNode | null) => ListNode | null = reverseList;\n',
    ],
    [
      'function tally(counts: Map<string, number[]>, n?: number): (number | null)',
      'const __ptapContract: (counts: Map<string, number[]>, n?: number) => (number | null) = tally;\n',
    ],
    [
      'function change(amount: number, coins: number[] = [1, 5]): number',
      'const __ptapContract: (amount: number, coins?: number[]) => number = change;\n',
    ],
    [
      'function apply(f: (x: number) => number = (x) => x)',
      'const __ptapContract: (f?: (x: number) => number) => unknown = apply;\n',
    ],
    ['function bare(a, b)', 'const __ptapContract: (a: any, b: any) => unknown = bare;\n'],
  ])('%s', (signature, expected) => {
    expect(contractSource(signature).source).toBe(expected);
  });
});
