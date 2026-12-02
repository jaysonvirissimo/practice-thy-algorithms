# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

*Practice Thy Algorithms* is a **static, in-browser** algorithm-practice app (Vite + React +
TypeScript), deployed to GitHub Pages. Users solve the bundled problems in **JavaScript, TypeScript,
Ruby, or Python** and verify them entirely client-side — no backend, no local language toolchains.
JavaScript runs natively in a Web Worker; TypeScript has its types stripped by Sucrase and then runs
exactly like JavaScript, while the in-browser TypeScript compiler type-checks it separately (advisory
only); Ruby runs via ruby.wasm; Python runs via Pyodide.

> History: this was formerly a multi-language local-CLI repo (Jest / RSpec / unittest per language).
> That workflow was retired in the browser cutover (M5); its final state is preserved under the
> `cli-final` git tag. Do not reintroduce per-language CLI dirs or test generators.

## Repository Structure

- `index.html`, `src/` — the browser app:
  - `src/data/` — `problems.ts` (loads `shared/problems.json` via the `@shared` alias and derives a
    typed `Problem` per language), `types.ts`, `storage.ts` (localStorage persistence).
  - `src/runner/` — the execution layer: `index.ts` (`getRunner(language)`), `JsRunner.ts`, `transpile.ts` (TypeScript type-stripping),
    `typecheck/` (the advisory TypeScript checker: `checker.ts`, `contract.ts`, `libs.ts`, its worker and `TypeChecker.ts` client),
    `comparison.ts`, `marshal.ts`, `harness.ts` (the JS in-runtime harness), `protocol.ts`, and the
    WASM runners `ruby/` and `python/` (each with a `*Runner.ts`, `*.worker.ts`, `prelude.*`,
    `driver.*`, and a `comparison.parity.test.ts`).
  - `src/components/` — React UI (`Catalog`, `Workspace`, `Editor`, `ResultsPanel`, `Hints`, …).
- `shared/problems.json` — the single source of truth for all problems (consumed directly by the app).
- `tests/e2e/` — Playwright end-to-end specs.
- `.github/workflows/deploy.yml` — build + test + deploy to GitHub Pages on push to `master`.

## Development Commands

```bash
npm install
npm run dev        # Vite dev server
npm run build      # tsc -b && vite build  → dist/
npm run preview    # serve the production build
npm test           # Vitest run (unit/component + Ruby & Python comparator parity)
npm run test:watch # Vitest watch
npm run test:e2e:install   # one-time Playwright browser install
npm run test:e2e           # Playwright (boots the real ruby.wasm / Pyodide runtimes)
```

Node 20 only (see `.tool-versions`); Ruby/Python execute in-browser, not locally.

## Architecture

- **Single source of truth.** `shared/problems.json` defines every problem: `title`, `description`,
  `complexity`, `parameters`, per-language `functionSignatures` and `returnType`, `testCases`, and an
  optional top-level language-agnostic `hints` array. `src/data/problems.ts` derives a `Problem`
  whose `languages: Record<Language, LangSpec>` holds, per language, the function name + arg names
  (from `parseSignature`), the editor seed template, and an `isListNodeReturn` flag.
- **Signature is authoritative.** `parseSignature` extracts the function name and argument names/order
  from `functionSignatures[language]`. The JSON `parameters[]` names and the `testCase.input` keys can
  diverge from the signature. The harness binds arguments **by name, falling back to positional
  order**, so such mismatches are handled. `parseSignature` also strips TypeScript annotations, `?`
  markers, and defaults, so the TS and JS signatures of a problem must bind the same argument names
  (asserted in `src/data/problems.test.ts`).
- **Assert in runtime.** Each language verifies natively in its own VM, then returns a structured
  `TestRunResult` (`protocolVersion: 1`, per-case `{description, passed, expected, actual, error?}`,
  `durationMs`, `runtimeError?`, `stdout`). JavaScript: a pure `runHarness` evaluated in a
  **fresh-per-run** Web Worker (so infinite loops are hard-killed by terminating it; 3 s timeout).
  TypeScript: the same worker lazily loads `src/runner/transpile.ts` (Sucrase), strips the types, and
  calls `runHarness(code, problem, 'typescript')`; a transpile failure is a `TypeScript syntax error`
  runtime error. Runs never type-check.
- **TypeScript type-checking (advisory).** `src/runner/typecheck/` runs a `ts.LanguageService` in a
  persistent worker, booted in the background when TypeScript is selected. It feeds a CodeMirror
  linter (as you type) and a "Type errors" list under the run's results, but **never blocks a run or
  affects Solved**. The checker sees only in-memory files: the ES2023 libs (`libs.ts`, no DOM), a
  `console` declaration, every `PREDEFINED_TYPES[*].typescript` text (so adding a predefined type
  reaches the checker automatically), a **contract** built from `functionSignatures.typescript`
  (`const __ptapContract: (params) => ret = fn;`, so a solution whose types drift from the problem
  is reported at its function name), and the user's code, with `strict: true`. The compiler is
  about 1 MB gzipped and loads only in that worker.
  Ruby/Python: a `prelude.*` (ListNode + helpers + comparators) loaded once in a **persistent** worker,
  plus a `driver.*` (`__ptap_run`) evaluated per run; on timeout the worker is terminated and the VM
  re-booted next run. Metadata reaches Ruby as base64-in-eval (the bridge can't pass a raw JS string)
  and Python via `pyodide.globals.set`; user `stdout` is captured separately from the result.
- **Comparison modes.** `comparison.mode` may be `exact`, `unordered_array`, or `set_equality`,
  implemented in `src/runner/comparison.ts` (JS) and mirrored in each language's prelude comparator.
  Cross-language agreement is guarded by `src/runner/__fixtures__/comparison-vectors.json`, asserted in
  Vitest for JS and by booting the real Ruby/Python VMs in the `comparison.parity.test.ts` suites.
- **ListNode marshalling.** A problem whose parameter or return type is `ListNode` passes `head` as an
  array (an optional `input.pos` wires a cycle); each runtime builds a ListNode for the call and
  serializes a ListNode return back to an array. No current problem uses ListNode (the generic
  linked-list problems were removed pending house-style rewrites), so the support is exercised by the
  synthetic problems in `src/runner/__fixtures__/problems.ts`. There are no tree problems.
- **Persistence (`src/data/storage.ts`).** Per-(problem, language) code, solved status, revealed-hint
  count, last language, and the Vim preference live in `localStorage`. Resilient (all access is
  try/caught — the app works with storage disabled). `clearProgress()` (the catalog's "Reset
  progress" control) removes every `pta:` key except the `pta:vim` / `pta:lang` preferences.

## Working with `shared/problems.json`

**House style.** Every problem, coding or Foundations, follows the house style below: whimsical
Medieval/Renaissance fintech and regtech. Apply it to every new or revised problem even when the request
doesn't mention it.

@docs/house-style.md

The app consumes the JSON **directly** — there is no code-generation step (the old generators were
removed at cutover).

**Adding test cases:** edit the problem's `testCases` array; verify with `npm run dev` (run a known
solution in each language) and `npm test`.

**Adding a problem:**
1. Add the entry to `shared/problems.json` with per-language `functionSignatures`/`returnType`,
   `parameters`, and `testCases`. Keep the `description` prescription-free (problem definition +
   constraints only) and put any technique/performance guidance in a graduated `hints` array — see
   the Problem Description Guidelines below. Python's seeded body is `pass`; Ruby's is an empty `end`;
   JS and TS are an empty brace body — all produced automatically from the signature. Every coding
   problem needs a `typescript` signature (annotated, e.g. `function f(nums: number[]): boolean`) and
   `returnType`.
2. Verify a correct solution passes in **all four** languages via `npm run dev`, and add a JS reference
   solution to `SOLUTIONS` in `src/runner/harness.test.ts` and an annotated TS one to `TS_SOLUTIONS`
   in `src/runner/typecheck/checker.test.ts` (tests require one per problem; the TS one must
   type-check clean against the signature).
3. Add the problem to the README's problem list.
4. If a return is a `ListNode`, set `returnType.<lang>` to `"ListNode"` so the harness serializes it.

### Problem Description Guidelines

Use academic, original phrasing in the house style (see `docs/house-style.md`; avoid copying problem
statements verbatim):

- Formal vocabulary: "implement", "design", "develop", "construct", "determine".
- Technical precision: "contiguous subsequence", "distinct shortest paths", "optimal solution".

**Keep the problem definition free of implementation prescriptions.** A description states *what* to
compute plus the input/output shape and constraints — never *how* to solve it. Do **not** name the
intended algorithm or technique (e.g. "binary search", "sliding window", "two-pointer", "DFS/BFS",
"dynamic programming", "memoization", "Floyd's tortoise-and-hare", "expand around centers"), and do
**not** restate the solution-time complexity in prose (e.g. "strive for an optimal O(n) solution
using constant space") — the target complexity already lives in the `complexity` field. That guidance
belongs in `hints` (see below). Genuine *constraints* that define the challenge (e.g. "must not use
division", "at most one valid pair") stay in the description.

**Hints carry the technique.** Put algorithmic/technique guidance and performance directives in the
optional top-level `hints` array, authored as a graduated 3-hint progression: conceptual nudge → name
the technique → implementation detail. Follow the `contains_duplicate` entry as the model. Hints render one at a
time through the "Reveal a hint" UI, so the user opts into spoilers rather than reading them in the
statement.

Examples of rephrasing (scene, then a formal specification sentence):
- Instead of "Given an array of integers, return true if any value appears twice…" → "A Florentine
  notary swears that every invoice in his payment register was settled only once, though his new
  velvet hat has aroused the auditors' suspicions. Implement a function that, given the register as
  an array of integer invoice numbers, returns true if any number appears more than once…".
- Instead of "Find the maximum value in an array…" → "A Lucchese banking house keeps a book of
  balances, one per client… Implement a function that, given the balances as an array of integers,
  returns the greatest balance recorded."

Keep complete requirements/constraints; be clear despite the formal tone; make it distinct from common
online statements.

**Constraint formatting:** use proper exponential notation — write `10^5`, not `105`. For algorithm
problems "105" almost always means 10^5 (100,000); prefer "up to 100,000 elements" for clarity.

### Analysis ("Foundations") problems

Entries with `"kind": "analysis"` are no-code exercises (step counting) graded in the UI by
`src/data/analysis.ts`. They never reach a runner. `src/data/problems.ts` loads them into
`ANALYSIS_PROBLEMS` (`getAnalysisProblem`), apart from the coding `PROBLEMS`. The catalog lists them
under **Foundations**, and `AnalysisWorkspace` renders them. Shape: `title`, `description`, `hints`,
optional `code` (a JavaScript procedure to analyze, rendered as a code block under the description),
`parts: [{ prompt, answer, explanation? }]`, where `answer` is `{ type: "integer", value }` (exact whole
number) or `{ type: "choice", choices, value }`. Omit `complexity`, because it would give answers away.
- State the cost model in the description (what counts as one step: direct read, inspection against a
  sought value, one-position shift, write/removal). Step counts are ambiguous without it.
- `explanation` shows only once a part is answered correctly; hints follow the usual 3-step progression.
- When adding step-count problems, extend the cost-model guard in `src/data/analysis.test.ts`, which
  recomputes the expected counts from N.
- When adding a problem with `code`, add its description's worked examples to the procedure test in
  `src/data/analysis.test.ts`, which runs each snippet.
- Persistence: draft answers live in `pta:answers:<key>` and the solved flag in `pta:answered:<key>`.

### Glossary (uncommon / archaic terms)

`shared/glossary.json` maps a key to `{ term, forms, definition, source: { url } }`. Any problem
(coding or analysis) opts in with `"glossary": ["folio", …]`. `src/data/glossary.ts` resolves the
keys at load time (an unknown key throws). `ProblemStatement` links the **first** whole-word,
case-insensitive match of any `forms` entry in the description to a `<dl>` glossary of
`<dfn>`/`<q cite>`/`<cite>` entries rendered beneath it.
- Quote the sense that fits the problem **verbatim from English Wiktionary** (CC BY-SA 4.0). Do not
  paraphrase or write a definition from memory. If no Wiktionary sense fits the period usage, leave
  the term unglossed (e.g. *pfennig* and *mark* only have modern German-currency senses).
- List every inflection that appears in the text in `forms` (`sheaves`, `engrossed`). Make sure
  the first match in the description is the intended sense. `src/data/glossary.test.ts` requires
  each listed term to appear in its description and each entry to be used by some problem.

### Result ordering & comparison metadata

- Some problems are order-insensitive (e.g. grouping anagrams, finding all zero-sum triplets). Give each `testCase` one
  consistent `expected` value and set `comparison.mode` to `unordered_array` (or `set_equality`) rather
  than trying to enumerate orderings. `exact` is the default.
- These modes are implemented once in `src/runner/comparison.ts` and mirrored in the Ruby/Python
  preludes; if you change comparator behavior, add/adjust a vector in
  `src/runner/__fixtures__/comparison-vectors.json` so the parity tests keep all languages aligned.
