import { getProblem } from '../data/problems';
import type { Problem, TestRunResult } from '../data/types';
import { runHarness } from './harness';
import { errorResult, type RunRequest, type RunResponse } from './protocol';

// Avoid pulling in the DOM `lib` typing of `self` (which conflicts with the
// app's tsconfig); narrow to just what the worker needs.
const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<RunRequest>) => void) | null;
  postMessage: (message: RunResponse) => void;
};

ctx.onmessage = async (e) => {
  const { requestId, userCode, problemKey, language } = e.data;
  const problem = getProblem(problemKey);

  const result = problem
    ? await safeRun(userCode, problem, language)
    : errorResult(`Unknown problem: ${problemKey}`);

  ctx.postMessage({ type: 'result', requestId, result });
};

async function safeRun(
  userCode: string,
  problem: Problem,
  language: RunRequest['language'],
): Promise<TestRunResult> {
  try {
    if (language === 'typescript') {
      // Loaded on demand so the transpiler never weighs on JavaScript runs.
      const { stripTypes } = await import('./transpile');
      const stripped = stripTypes(userCode);
      if ('error' in stripped) {
        return errorResult(`TypeScript syntax error: ${stripped.error}`);
      }
      return runHarness(stripped.code, problem, 'typescript');
    }
    return runHarness(userCode, problem, 'javascript');
  } catch (err) {
    return errorResult(err instanceof Error ? err.message : String(err));
  }
}
