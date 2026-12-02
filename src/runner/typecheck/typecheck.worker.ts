import type { TypecheckRequest, TypecheckResponse } from '../protocol';
import type { Checker, TypeDiagnostic } from './checker';

// The TypeScript compiler and its libs are several MB, so they load only when
// this worker boots, i.e. once TypeScript is selected.

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<TypecheckRequest>) => void) | null;
  postMessage: (message: TypecheckResponse) => void;
};

let checker: Promise<Checker> | null = null;

function boot(): Promise<Checker> {
  checker ??= Promise.all([import('./checker'), import('./libs')]).then(
    ([{ createChecker }, { LIB_FILES }]) => {
      const created = createChecker(LIB_FILES);
      // Warm up: the first check parses the ES libs, which takes the longest.
      created.check('', 'function warmUp(): void');
      return created;
    },
  );
  return checker;
}

ctx.onmessage = async (e) => {
  const msg = e.data;
  if (msg.type === 'init') {
    try {
      await boot();
      ctx.postMessage({ type: 'ready' });
    } catch (err) {
      ctx.postMessage({
        type: 'init-error',
        message: err instanceof Error ? err.message : String(err),
      });
    }
    return;
  }
  let diagnostics: TypeDiagnostic[] = [];
  try {
    diagnostics = (await boot()).check(msg.code, msg.signature);
  } catch {
    // An internal checker failure is not the user's error: report nothing.
  }
  ctx.postMessage({ type: 'diagnostics', requestId: msg.requestId, diagnostics });
};
