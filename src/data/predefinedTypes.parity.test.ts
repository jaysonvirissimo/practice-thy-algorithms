import { describe, expect, it } from 'vitest';
import marshalSource from '../runner/marshal.ts?raw';
import { stripTypes } from '../runner/transpile';
import { PREDEFINED_TYPES } from './predefinedTypes';

// marshal.ts holds the *executable* ListNode the harness uses directly, so the
// catalog can't be its source. Guard against drift instead: the catalog's TS text
// must appear verbatim in marshal.ts (modulo the `export ` keyword the module needs
// but the displayed text omits). Mirrors the runtime comparison.parity.test.ts idiom.
describe('JS/TS ListNode parity (marshal.ts ↔ catalog)', () => {
  it('marshal.ts contains the catalog TypeScript ListNode class verbatim', () => {
    expect(marshalSource).toContain(
      `export ${PREDEFINED_TYPES.ListNode.typescript}`,
    );
  });

  it('the JavaScript text is the TypeScript text with its types stripped', () => {
    const stripped = stripTypes(PREDEFINED_TYPES.ListNode.typescript);
    if ('error' in stripped) throw new Error(stripped.error);
    // Stripping leaves whitespace where annotations stood; compare code tokens.
    const normalize = (s: string) => s.replace(/\s+/g, ' ').trim();
    expect(normalize(stripped.code)).toBe(
      normalize(PREDEFINED_TYPES.ListNode.javascript),
    );
  });
});
