import { splitSignature } from '../../data/problems';

/** Name of the binding the contract file assigns the user's function to. */
export const CONTRACT_BINDING = '__ptapContract';

/** Cut a raw argument at its first top-level `=` (a default), ignoring `=>`. */
function cutDefault(arg: string): { head: string; hasDefault: boolean } {
  let depth = 0;
  for (let i = 0; i < arg.length; i++) {
    const ch = arg[i];
    if ('([{<'.includes(ch)) depth++;
    else if (')]}'.includes(ch) || (ch === '>' && arg[i - 1] !== '=')) depth--;
    else if (ch === '=' && depth === 0 && arg[i + 1] !== '>') {
      return { head: arg.slice(0, i).trim(), hasDefault: true };
    }
  }
  return { head: arg.trim(), hasDefault: false };
}

/**
 * Turn one signature argument into a function-type parameter: a default makes
 * it optional, and a missing annotation becomes `any` so the contract never
 * trips `noImplicitAny` itself.
 */
function toTypeParam(arg: string): string {
  const { head, hasDefault } = cutDefault(arg);
  const colon = head.indexOf(':');
  const name = (colon < 0 ? head : head.slice(0, colon)).trim();
  const type = colon < 0 ? 'any' : head.slice(colon + 1).trim();
  const optional = hasDefault || name.endsWith('?');
  return `${name.replace(/\?$/, '')}${optional ? '?' : ''}: ${type}`;
}

/**
 * Source for the checker's contract file: assigns the user's function to a
 * binding typed by the problem's TypeScript signature, so a solution whose
 * parameter or return types drift from the problem is reported. For
 * `function containsDuplicate(nums: number[]): boolean` this is
 * `const __ptapContract: (nums: number[]) => boolean = containsDuplicate;`.
 */
export function contractSource(signature: string): {
  functionName: string;
  source: string;
} {
  const { functionName, rawArgs, afterParams } = splitSignature(signature);
  const params = rawArgs.map(toTypeParam).join(', ');
  const returnType = afterParams.startsWith(':')
    ? afterParams.slice(1).trim()
    : 'unknown';
  return {
    functionName,
    source: `const ${CONTRACT_BINDING}: (${params}) => ${returnType} = ${functionName};\n`,
  };
}
