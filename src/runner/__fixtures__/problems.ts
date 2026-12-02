// Synthetic coding problems for runner tests. They cover behavior no problem in
// shared/problems.json exercises at the moment: argument binding by name vs.
// position, unordered comparison, and ListNode params/returns (with and without a
// cycle). Built with the app's own deriveProblem, so they take the same path as
// real entries.

import { deriveProblem } from '../../data/problems';
import type { Problem, RawProblem } from '../../data/types';

function fixture(key: string, raw: RawProblem): Problem {
  return deriveProblem(key, raw);
}

/** Two args, exact comparison. The first input key (`values`) differs from the arg name. */
export const pairSum = fixture('fixture_pair_sum', {
  title: 'Pair Sum',
  description: 'Return the indices of the two entries that add up to the target.',
  complexity: 'O(n)',
  parameters: [
    { name: 'values', type: 'array<integer>', description: 'Integers' },
    { name: 'target', type: 'integer', description: 'Target sum' },
  ],
  returnType: {
    javascript: 'array<integer>',
    typescript: 'array<integer>',
    ruby: 'array<integer>',
    python: 'list<integer>',
  },
  functionSignatures: {
    javascript: 'function pairSum(nums, target)',
    typescript: 'function pairSum(nums: number[], target: number): number[]',
    ruby: 'def pair_sum(nums, target)',
    python: 'def pair_sum(nums, target)',
  },
  testCases: [
    { input: { values: [2, 7, 11, 15], target: 9 }, expected: [0, 1], description: 'leading pair' },
    { input: { values: [3, 2, 4], target: 6 }, expected: [1, 2], description: 'trailing pair' },
    { input: { values: [3, 3], target: 6 }, expected: [0, 1], description: 'equal values' },
  ],
});

/** Unordered comparison over nested arrays; the input array must survive mutation. */
export const zeroTriplets = fixture('fixture_zero_triplets', {
  title: 'Zero Triplets',
  description: 'Return every distinct triplet summing to zero, in any order.',
  complexity: 'O(n^2)',
  parameters: [{ name: 'nums', type: 'array<integer>', description: 'Integers' }],
  returnType: {
    javascript: 'array<array<integer>>',
    typescript: 'array<array<integer>>',
    ruby: 'array<array<integer>>',
    python: 'list<list<integer>>',
  },
  functionSignatures: {
    javascript: 'function zeroTriplets(nums)',
    typescript: 'function zeroTriplets(nums: number[]): number[][]',
    ruby: 'def zero_triplets(nums)',
    python: 'def zero_triplets(nums)',
  },
  testCases: [
    {
      input: { nums: [-1, 0, 1, 2, -1, -4] },
      expected: [[-1, 0, 1], [-1, -1, 2]],
      description: 'two triplets, listed out of order',
      comparison: { mode: 'unordered_array', type: 'array<array<integer>>' },
    },
    {
      input: { nums: [0, 1, 1] },
      expected: [],
      description: 'no triplets',
      comparison: { mode: 'unordered_array', type: 'array<array<integer>>' },
    },
  ],
});

/** ListNode param and ListNode return. */
export const reverseList = fixture('fixture_reverse_list', {
  title: 'Reverse List',
  description: 'Reverse a singly linked list.',
  complexity: 'O(n)',
  parameters: [{ name: 'head', type: 'ListNode', description: 'List head' }],
  returnType: { javascript: 'ListNode', typescript: 'ListNode', ruby: 'ListNode', python: 'ListNode' },
  functionSignatures: {
    javascript: 'function reverseList(head)',
    typescript: 'function reverseList(head: ListNode | null): ListNode | null',
    ruby: 'def reverse_list(head)',
    python: 'def reverse_list(head)',
  },
  testCases: [
    { input: { head: [1, 2, 3, 4, 5] }, expected: [5, 4, 3, 2, 1], description: 'five nodes' },
    { input: { head: [] }, expected: [], description: 'empty list' },
  ],
});

/** ListNode param plus a scalar, ListNode return. */
export const dropFromEnd = fixture('fixture_drop_from_end', {
  title: 'Drop From End',
  description: 'Remove the nth node from the end of a list.',
  complexity: 'O(n)',
  parameters: [
    { name: 'head', type: 'ListNode', description: 'List head' },
    { name: 'n', type: 'integer', description: 'Position from the end' },
  ],
  returnType: { javascript: 'ListNode', typescript: 'ListNode', ruby: 'ListNode', python: 'ListNode' },
  functionSignatures: {
    javascript: 'function dropFromEnd(head, n)',
    typescript: 'function dropFromEnd(head: ListNode | null, n: number): ListNode | null',
    ruby: 'def drop_from_end(head, n)',
    python: 'def drop_from_end(head, n)',
  },
  testCases: [
    { input: { head: [1, 2, 3, 4, 5], n: 2 }, expected: [1, 2, 3, 5], description: 'middle node' },
    { input: { head: [1], n: 1 }, expected: [], description: 'only node' },
  ],
});

/** ListNode param wired into a cycle by `pos`; boolean return. */
export const detectCycle = fixture('fixture_detect_cycle', {
  title: 'Detect Cycle',
  description: 'Determine whether a linked list contains a cycle.',
  complexity: 'O(n)',
  parameters: [{ name: 'head', type: 'ListNode', description: 'List head' }],
  returnType: { javascript: 'boolean', typescript: 'boolean', ruby: 'boolean', python: 'boolean' },
  functionSignatures: {
    javascript: 'function detectCycle(head)',
    typescript: 'function detectCycle(head: ListNode | null): boolean',
    ruby: 'def detect_cycle(head)',
    python: 'def detect_cycle(head)',
  },
  testCases: [
    { input: { head: [3, 2, 0, -4], pos: 1 }, expected: true, description: 'tail links to second node' },
    { input: { head: [1, 2], pos: -1 }, expected: false, description: 'no cycle' },
  ],
});
