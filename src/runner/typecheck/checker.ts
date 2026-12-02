import ts from 'typescript';
import { PREDEFINED_TYPES } from '../../data/predefinedTypes';
import { contractSource } from './contract';

/** A type-checker finding, positioned in the user's code. */
export interface TypeDiagnostic {
  /** Character offsets into the user's code. */
  from: number;
  to: number;
  /** 1-based line of `from`. */
  line: number;
  message: string;
  severity: 'error' | 'warning';
}

const LIB_DIR = '/lib/';
const ROOT_LIB = 'lib.es2023.d.ts';
const SOLUTION = '/solution.ts';
const CONTRACT = '/contract.ts';
const AMBIENT = '/ambient.d.ts';
const PREDEFINED = '/predefined.ts';

/** TS2304, "Cannot find name 'x'.": a missing function is the harness's to report. */
const CANNOT_FIND_NAME = 2304;

// `console` is the only host global user code can reach (the harness captures
// it); everything else the checker sees comes from the ES libs.
const AMBIENT_SOURCE = `declare const console: {
  log(...data: unknown[]): void;
  info(...data: unknown[]): void;
  warn(...data: unknown[]): void;
  error(...data: unknown[]): void;
  debug(...data: unknown[]): void;
};
`;

/**
 * Every predefined type (ListNode, …) exactly as the editor's Predefined box
 * shows it, as one global script, so user annotations can name them.
 */
export const PREDEFINED_SOURCE =
  Object.values(PREDEFINED_TYPES)
    .map((t) => t.typescript)
    .join('\n\n') + '\n';

const OPTIONS: ts.CompilerOptions = {
  strict: true,
  target: ts.ScriptTarget.ES2022,
  lib: [ROOT_LIB],
  types: [],
  noEmit: true,
  skipLibCheck: true,
};

export interface Checker {
  /** Type-check `code` against the problem's TypeScript `signature`. */
  check(code: string, signature: string): TypeDiagnostic[];
}

/**
 * A TypeScript language service over an in-memory file system: the ES libs, a
 * `console` declaration, the predefined types, a signature contract, and the
 * user's solution. Successive checks are incremental (only changed files are
 * re-parsed), which keeps as-you-type linting cheap after the first check.
 */
export function createChecker(libFiles: Record<string, string>): Checker {
  const files = new Map<string, { text: string; version: number }>();
  const put = (name: string, text: string) => {
    const existing = files.get(name);
    if (existing?.text === text) return;
    files.set(name, { text, version: (existing?.version ?? 0) + 1 });
  };
  for (const [name, text] of Object.entries(libFiles)) put(LIB_DIR + name, text);
  put(AMBIENT, AMBIENT_SOURCE);
  put(PREDEFINED, PREDEFINED_SOURCE);
  put(CONTRACT, '');
  put(SOLUTION, '');

  const host: ts.LanguageServiceHost = {
    getScriptFileNames: () => [AMBIENT, PREDEFINED, CONTRACT, SOLUTION],
    getScriptVersion: (name) => String(files.get(name)?.version ?? 0),
    getScriptSnapshot: (name) => {
      const file = files.get(name);
      return file ? ts.ScriptSnapshot.fromString(file.text) : undefined;
    },
    getCurrentDirectory: () => '/',
    getCompilationSettings: () => OPTIONS,
    getDefaultLibFileName: () => LIB_DIR + ROOT_LIB,
    fileExists: (name) => files.has(name),
    readFile: (name) => files.get(name)?.text,
  };
  const service = ts.createLanguageService(host, ts.createDocumentRegistry());

  return {
    check(code, signature) {
      const contract = contractSource(signature);
      put(SOLUTION, code);
      put(CONTRACT, contract.source);

      const syntactic = service.getSyntacticDiagnostics(SOLUTION);
      const results = [
        ...syntactic,
        ...service.getSemanticDiagnostics(SOLUTION),
      ].flatMap((d) => toTypeDiagnostic(d, code));

      // Only compare against the contract once the solution parses; a syntax
      // error would otherwise surface twice.
      if (syntactic.length === 0) {
        for (const d of service.getSemanticDiagnostics(CONTRACT)) {
          if (d.code === CANNOT_FIND_NAME) continue;
          const severity = toSeverity(d.category);
          if (!severity) continue;
          const { from, to } = locateFunction(code, contract.functionName);
          results.push({
            from,
            to,
            line: lineOf(code, from),
            message: `${contract.functionName} doesn't match the expected signature \`${signature}\`: ${flatten(d.messageText)}`,
            severity,
          });
        }
      }
      return results.sort((a, b) => a.from - b.from);
    },
  };
}

function toSeverity(category: ts.DiagnosticCategory): TypeDiagnostic['severity'] | null {
  if (category === ts.DiagnosticCategory.Error) return 'error';
  if (category === ts.DiagnosticCategory.Warning) return 'warning';
  return null;
}

function toTypeDiagnostic(d: ts.Diagnostic, code: string): TypeDiagnostic[] {
  const severity = toSeverity(d.category);
  if (!severity) return [];
  const from = Math.min(d.start ?? 0, code.length);
  const to = Math.min(from + (d.length ?? 0), code.length);
  return [{ from, to, line: lineOf(code, from), message: flatten(d.messageText), severity }];
}

function flatten(text: string | ts.DiagnosticMessageChain): string {
  return ts.flattenDiagnosticMessageText(text, '\n');
}

function lineOf(code: string, offset: number): number {
  let line = 1;
  for (let i = 0; i < offset && i < code.length; i++) if (code[i] === '\n') line++;
  return line;
}

/** The span of the user's declaration of `name`, else the first line. */
function locateFunction(code: string, name: string): { from: number; to: number } {
  const escaped = name.replace(/[$]/g, '\\$');
  const match = new RegExp(
    `\\b(?:function\\s*\\*?\\s*|(?:const|let|var)\\s+)(${escaped})\\b`,
  ).exec(code);
  if (match) {
    const from = match.index + match[0].length - name.length;
    return { from, to: from + name.length };
  }
  const end = code.indexOf('\n');
  return { from: 0, to: end < 0 ? code.length : end };
}
