import { describe, it, expect } from 'vitest';
import { runHarness } from './harness';
import { stripTypes } from './transpile';
import { PROBLEMS, getProblem } from '../data/problems';
import type { Problem } from '../data/types';
import {
  detectCycle,
  dropFromEnd,
  pairSum,
  reverseList,
  zeroTriplets,
} from './__fixtures__/problems';

function problem(key: string): Problem {
  const p = getProblem(key);
  if (!p) throw new Error(`missing problem ${key}`);
  return p;
}

/** Strip TS types as the worker does, failing the test on a transpile error. */
function ts(code: string): string {
  const out = stripTypes(code);
  if ('error' in out) throw new Error(out.error);
  return out.code;
}

// Reference solutions for every problem in shared/problems.json, named to match
// functionSignatures.javascript.
const SOLUTIONS: Record<string, string> = {
  contains_duplicate: `function containsDuplicate(nums){
    const seen = new Set();
    for (const n of nums) { if (seen.has(n)) return true; seen.add(n); }
    return false;
  }`,
  array_intersection: `function intersectAccounts(firstRoll, secondRoll){
    const second = new Set(secondRoll);
    const added = new Set();
    const result = [];
    for (const n of firstRoll) {
      if (second.has(n) && !added.has(n)) { added.add(n); result.push(n); }
    }
    return result;
  }`,
  missing_alphabet_letter: `function missingSeal(marks){
    for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
      if (!marks.includes(letter)) return letter;
    }
  }`,
  first_unique_character: `function firstLoneUnderwriter(marks){
    const counts = {};
    for (const ch of marks) counts[ch] = (counts[ch] || 0) + 1;
    for (const ch of marks) if (counts[ch] === 1) return ch;
    return '';
  }`,
  augsburg_bill_index: `function findBill(billNumbers, sought){
    let lo = 0, hi = billNumbers.length - 1;
    while (lo <= hi) {
      const mid = lo + ((hi - lo) >> 1);
      if (billNumbers[mid] === sought) return mid;
      if (billNumbers[mid] < sought) lo = mid + 1; else hi = mid - 1;
    }
    return -1;
  }`,
  greatest_balance: `function greatestBalance(balances){
    let best = balances[0];
    for (let i = 1; i < balances.length; i++) if (balances[i] > best) best = balances[i];
    return best;
  }`,
  swift_seizure: `function hasSeizure(manifest){
    for (const letter of manifest) if (letter === 'X') return true;
    return false;
  }`,
};

// Fixture solutions. They run inside the harness's `new Function` scope, so they
// may not reference the host's ListNode class — list solutions use plain
// `{ next }` dummies.
const PAIR_SUM = `function pairSum(nums, target){
  const seen = {};
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen[need] !== undefined) return [seen[need], i];
    seen[nums[i]] = i;
  }
}`;

const FIXTURE_SOLUTIONS: [Problem, string][] = [
  [pairSum, PAIR_SUM],
  [
    zeroTriplets,
    `function zeroTriplets(nums){
      nums.sort((a,b)=>a-b);
      const res = [];
      for (let i = 0; i < nums.length - 2; i++) {
        if (i > 0 && nums[i] === nums[i-1]) continue;
        let lo = i+1, hi = nums.length-1;
        while (lo < hi) {
          const sum = nums[i] + nums[lo] + nums[hi];
          if (sum < 0) lo++;
          else if (sum > 0) hi--;
          else {
            res.push([nums[i], nums[lo], nums[hi]]);
            while (lo < hi && nums[lo] === nums[lo+1]) lo++;
            while (lo < hi && nums[hi] === nums[hi-1]) hi--;
            lo++; hi--;
          }
        }
      }
      return res;
    }`,
  ],
  [
    reverseList,
    `function reverseList(head){
      let prev = null, cur = head;
      while (cur) { const n = cur.next; cur.next = prev; prev = cur; cur = n; }
      return prev;
    }`,
  ],
  [
    dropFromEnd,
    `function dropFromEnd(head, n){
      const dummy = { next: head };
      let fast = dummy, slow = dummy;
      for (let i = 0; i < n; i++) fast = fast.next;
      while (fast.next) { fast = fast.next; slow = slow.next; }
      slow.next = slow.next.next;
      return dummy.next;
    }`,
  ],
  [
    detectCycle,
    `function detectCycle(head){
      let slow = head, fast = head;
      while (fast && fast.next) {
        slow = slow.next; fast = fast.next.next;
        if (slow === fast) return true;
      }
      return false;
    }`,
  ],
];

function expectAllPass(result: ReturnType<typeof runHarness>) {
  expect(result.runtimeError).toBeUndefined();
  expect(result.passed).toBe(true);
  expect(result.cases.length).toBeGreaterThan(0);
  expect(result.cases.every((c) => c.passed)).toBe(true);
}

describe('runHarness with correct reference solutions', () => {
  it('has a reference solution for every problem', () => {
    expect(Object.keys(SOLUTIONS).sort()).toEqual(
      PROBLEMS.map((p) => p.key).sort(),
    );
  });

  for (const [key, code] of Object.entries(SOLUTIONS)) {
    it(`${key} passes all cases`, () => {
      expectAllPass(runHarness(code, problem(key)));
    });
  }

  for (const [fixture, code] of FIXTURE_SOLUTIONS) {
    it(`${fixture.key} passes all cases`, () => {
      expectAllPass(runHarness(code, fixture));
    });
  }

  it('does not corrupt shared data when run twice (in-place mutation)', () => {
    // zeroTriplets sorts nums in place.
    const [, code] = FIXTURE_SOLUTIONS[1];
    expect(runHarness(code, zeroTriplets).passed).toBe(true);
    expect(runHarness(code, zeroTriplets).passed).toBe(true);
  });
});

describe('runHarness failure modes', () => {
  it('reports a wrong solution as failed with a populated case', () => {
    const result = runHarness('function pairSum(){ return [9, 9]; }', pairSum);
    expect(result.passed).toBe(false);
    const failing = result.cases.find((c) => !c.passed);
    expect(failing).toBeDefined();
    expect(failing?.actual).toEqual([9, 9]);
  });

  it('reports a syntax error as runtimeError with no cases', () => {
    const result = runHarness('function pairSum(nums, target) {', pairSum);
    expect(result.runtimeError).toBeDefined();
    expect(result.cases).toHaveLength(0);
  });

  it('reports a missing function as runtimeError', () => {
    const result = runHarness('const x = 1;', pairSum);
    expect(result.runtimeError).toContain('pairSum');
    expect(result.cases).toHaveLength(0);
  });

  it('isolates a per-case throw without aborting other cases', () => {
    const code = PAIR_SUM.replace(
      '{\n  const seen',
      "{\n  if (nums.length === 2) throw new Error('boom');\n  const seen",
    );
    expect(code).toContain('boom');
    const result = runHarness(code, pairSum);
    expect(result.runtimeError).toBeUndefined();
    const errored = result.cases.filter((c) => c.error);
    expect(errored.length).toBeGreaterThan(0);
    expect(errored[0].error).toContain('boom');
  });

  it('captures stdout separately from the result protocol', () => {
    const code = PAIR_SUM.replace(
      '{\n  const seen',
      "{\n  console.log('debugging', nums.length);\n  const seen",
    );
    const result = runHarness(code, pairSum);
    expect(result.passed).toBe(true);
    expect(result.stdout).toContain('debugging');
  });
});

describe('runHarness with type-stripped TypeScript', () => {
  it('passes an annotated solution with interfaces, generics, and assertions', () => {
    const code = ts(`interface Ledger { seen: Set<number> }
function containsDuplicate(nums: number[]): boolean {
  const ledger: Ledger = { seen: new Set<number>() };
  for (const n of nums) {
    if (ledger.seen.has(n)) return true;
    ledger.seen.add(n as number);
  }
  return false;
}`);
    expectAllPass(
      runHarness(code, problem('contains_duplicate'), 'typescript'),
    );
  });

  it('passes a ListNode solution annotated with the predefined type', () => {
    const code = ts(`function reverseList(head: ListNode | null): ListNode | null {
  let prev: ListNode | null = null;
  let cur = head;
  while (cur) { const n = cur.next; cur.next = prev; prev = cur; cur = n; }
  return prev;
}`);
    expectAllPass(runHarness(code, reverseList, 'typescript'));
  });

  it('runs the TS editor seed and fails cleanly', () => {
    const seed = problem('contains_duplicate').languages.typescript.signatureTemplate;
    const result = runHarness(ts(seed), problem('contains_duplicate'), 'typescript');
    expect(result.runtimeError).toBeUndefined();
    expect(result.passed).toBe(false);
  });

  it('reports a TypeScript syntax error from the transpiler', () => {
    const out = stripTypes('function containsDuplicate(nums: number[] {');
    expect('error' in out).toBe(true);
  });

  it('runs despite type errors (the checker reports them separately)', () => {
    const code = ts(`function containsDuplicate(nums: string): number {
  return new Set(nums).size !== nums.length as any;
}`);
    expectAllPass(
      runHarness(code, problem('contains_duplicate'), 'typescript'),
    );
  });
});
