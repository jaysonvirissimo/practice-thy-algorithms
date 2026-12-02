import rawProblems from '@shared/problems.json';
import type {
  AnalysisProblem,
  Language,
  LangSpec,
  Problem,
  RawAnalysisProblem,
  RawEntry,
  RawProblem,
} from './types';
import { LANGUAGES } from './types';
import { isPredefinedType } from './predefinedTypes';
import { resolveGlossary } from './glossary';

/**
 * Parse a JavaScript, TypeScript, Ruby, or Python function signature into its
 * name and argument names.
 *
 * The JSON `parameters[]` names may differ from the signature's (e.g.
 * array_intersection names its params `firstRoll`/`secondRoll`), so the
 * signature is the authoritative source. The scan is bracket-depth aware so
 * default values and type annotations containing commas or parentheses survive
 * intact, e.g. `function coinChange(amount, coins = [1, 5, 10, 25])`,
 * `def coin_change(amount, coins = [1, 5, 10, 25])`, or
 * `function tally(counts: Map<string, number[]>): (number | null)`. Each argument
 * is cut at its first top-level `=` (default) or `:` (TS annotation), and a
 * TS optional marker (`n?`) is dropped.
 */
export function parseSignature(signature: string): {
  functionName: string;
  argNames: string[];
} {
  const { functionName, rawArgs } = splitSignature(signature);
  return {
    functionName,
    // Keep declaration order; drop defaults, annotations, and `?`.
    argNames: rawArgs
      .map((a) => a.split(/[=:]/)[0].trim().replace(/\?$/, ''))
      .filter((a) => a.length > 0),
  };
}

/**
 * The bracket-depth scan behind `parseSignature`: the function name, each
 * top-level argument's raw text (annotations and defaults intact), and the text
 * after the parameter list's closing `)` (for TypeScript, `: ReturnType`). The
 * TypeScript checker builds its signature contract from these pieces.
 */
export function splitSignature(signature: string): {
  functionName: string;
  rawArgs: string[];
  afterParams: string;
} {
  const nameMatch = signature.match(/(?:function|def)\s+([A-Za-z0-9_$]+)/);
  const functionName = nameMatch ? nameMatch[1] : '';

  const open = signature.indexOf('(');
  if (open < 0) return { functionName, rawArgs: [], afterParams: '' };

  // Split the parenthesized list on top-level commas, stopping at the `)` that
  // matches `open` (so a parenthesized return type is never swallowed).
  const rawArgs: string[] = [];
  let depth = 0;
  let current = '';
  let close = signature.length;
  for (let i = open + 1; i < signature.length; i++) {
    const ch = signature[i];
    const prev = signature[i - 1];
    if (ch === '(' || ch === '[' || ch === '{' || ch === '<') depth++;
    else if (ch === ')' || ch === ']' || ch === '}' || (ch === '>' && prev !== '=')) {
      if (ch === ')' && depth === 0) {
        close = i;
        break;
      }
      depth--;
    }

    if (ch === ',' && depth === 0) {
      rawArgs.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) rawArgs.push(current);

  return {
    functionName,
    rawArgs: rawArgs.map((a) => a.trim()).filter((a) => a.length > 0),
    afterParams: signature.slice(close + 1).trim(),
  };
}

function deriveLangSpec(
  signature: string,
  paramTypes: string[],
  returnType: string,
  language: Language,
): LangSpec {
  const { functionName, argNames } = parseSignature(signature);
  // Ruby needs an `end`; Python needs a colon + indented body (`pass` so the
  // bare template parses and runs); JS and TS need a brace body.
  const body =
    language === 'ruby'
      ? `\n  \nend\n`
      : language === 'python'
        ? `:\n    pass\n`
        : ` {\n  \n}\n`;
  // Catalog types referenced by the signature (params ∪ return), in order,
  // deduped — drives the read-only "Predefined" box; empty for primitive-only
  // problems.
  const predefinedTypes: string[] = [];
  for (const t of [...paramTypes, returnType]) {
    if (isPredefinedType(t) && !predefinedTypes.includes(t)) {
      predefinedTypes.push(t);
    }
  }
  return {
    functionName,
    argNames,
    paramTypes,
    signature,
    signatureTemplate: signature + body,
    isListNodeReturn: returnType === 'ListNode',
    predefinedTypes,
  };
}

/** Derive the app's Problem from a raw coding entry (exported for test fixtures). */
export function deriveProblem(key: string, raw: RawProblem): Problem {
  const paramTypes = raw.parameters.map((p) => p.type);
  const languages = Object.fromEntries(
    LANGUAGES.map((language) => {
      const signature = raw.functionSignatures[language];
      if (!signature) {
        throw new Error(`Problem "${key}" has no ${language} signature`);
      }
      return [
        language,
        deriveLangSpec(signature, paramTypes, raw.returnType[language], language),
      ];
    }),
  ) as Record<Language, LangSpec>;
  return {
    key,
    title: raw.title,
    description: raw.description,
    complexity: raw.complexity,
    testCases: raw.testCases,
    hints: raw.hints,
    glossary: resolveGlossary(raw.glossary, key),
    languages,
  };
}

function isAnalysis(raw: RawEntry): raw is RawAnalysisProblem {
  return raw.kind === 'analysis';
}

const ENTRIES = Object.entries(rawProblems as Record<string, RawEntry>);

/** All coding problems, in the order they appear in problems.json. */
export const PROBLEMS: Problem[] = ENTRIES.flatMap(([key, raw]) =>
  isAnalysis(raw) ? [] : [deriveProblem(key, raw)],
);

/** All analysis (no-code) problems, in the order they appear in problems.json. */
export const ANALYSIS_PROBLEMS: AnalysisProblem[] = ENTRIES.flatMap(
  ([key, raw]) =>
    isAnalysis(raw)
      ? [
          {
            key,
            title: raw.title,
            description: raw.description,
            code: raw.code,
            parts: raw.parts,
            hints: raw.hints,
            glossary: resolveGlossary(raw.glossary, key),
          },
        ]
      : [],
);

const BY_KEY = new Map(PROBLEMS.map((p) => [p.key, p]));
const ANALYSIS_BY_KEY = new Map(ANALYSIS_PROBLEMS.map((p) => [p.key, p]));

export function getProblem(key: string): Problem | undefined {
  return BY_KEY.get(key);
}

export function getAnalysisProblem(key: string): AnalysisProblem | undefined {
  return ANALYSIS_BY_KEY.get(key);
}
