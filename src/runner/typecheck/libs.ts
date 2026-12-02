// The ES2023 standard library declarations the checker compiles against, read
// raw from the installed TypeScript package. Deliberately no DOM: user code runs
// in a worker with no document, and lib.dom alone is about 1.5 MB. The only host
// global the harness provides, `console`, is declared in checker.ts instead.
// `*.full.d.ts` files pull in DOM, so they are excluded.

const raw = import.meta.glob<string>(
  [
    '/node_modules/typescript/lib/lib.es5.d.ts',
    '/node_modules/typescript/lib/lib.decorators*.d.ts',
    '/node_modules/typescript/lib/lib.es20{15,16,17,18,19,20,21,22,23}*.d.ts',
    '!**/*.full.d.ts',
  ],
  { query: '?raw', import: 'default', eager: true },
);

/** lib file name (e.g. `lib.es2015.core.d.ts`) → its declaration text. */
export const LIB_FILES: Record<string, string> = Object.fromEntries(
  Object.entries(raw).map(([path, text]) => [
    path.slice(path.lastIndexOf('/') + 1),
    text,
  ]),
);
