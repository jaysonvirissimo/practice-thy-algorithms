import { transform } from 'sucrase';

/**
 * Strip TypeScript syntax from user code so the JavaScript harness can run it.
 * This is a transform only, with no type-checking, as with `node --strip-types`;
 * type errors are reported separately (and never block a run) by `typecheck/`.
 * Sucrase keeps line numbers, so runtime error locations still point at the
 * user's source. ES syntax is left untouched.
 */
export function stripTypes(code: string): { code: string } | { error: string } {
  try {
    return {
      code: transform(code, {
        transforms: ['typescript'],
        disableESTransforms: true,
      }).code,
    };
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}
