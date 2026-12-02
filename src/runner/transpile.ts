import { transform } from 'sucrase';

/**
 * Strip TypeScript syntax from user code so the JavaScript harness can run it.
 * This is a transform only, with no type-checking: type errors are ignored, as
 * with `node --strip-types`. Sucrase keeps line numbers, so runtime error
 * locations still point at the user's source. ES syntax is left untouched.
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
