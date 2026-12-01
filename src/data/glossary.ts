import rawGlossary from '@shared/glossary.json';
import type { GlossaryEntry } from './types';

/**
 * Definitions for uncommon or archaic terms, quoted from Wiktionary
 * (CC BY-SA 4.0). Problems opt in by listing keys in their `glossary` array.
 */
export const GLOSSARY: Record<string, Omit<GlossaryEntry, 'key'>> = rawGlossary;

export const GLOSSARY_LICENSE = {
  name: 'CC BY-SA 4.0',
  url: 'https://creativecommons.org/licenses/by-sa/4.0/',
} as const;

/** Resolve a problem's glossary keys; throws on an unknown key so typos fail fast. */
export function resolveGlossary(
  keys: string[] | undefined,
  problemKey: string,
): GlossaryEntry[] | undefined {
  if (!keys || keys.length === 0) return undefined;
  return keys.map((key) => {
    const entry = GLOSSARY[key];
    if (!entry) {
      throw new Error(`Unknown glossary key "${key}" in problem "${problemKey}"`);
    }
    return { key, ...entry };
  });
}

/** The fragment id of an entry's defining instance (its `<dfn>`). */
export const glossaryId = (entry: GlossaryEntry) => `gloss-${entry.key}`;

export type Segment = string | { entry: GlossaryEntry; text: string };

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Split `text` so that the first occurrence of each entry (any of its forms,
 * whole-word, case-insensitive) becomes a marked segment that keeps the text's
 * original casing. Later occurrences stay plain.
 */
export function segmentText(text: string, entries: GlossaryEntry[]): Segment[] {
  const matches: { start: number; end: number; entry: GlossaryEntry }[] = [];
  for (const entry of entries) {
    // Longest forms first, so "engrossed" wins over a hypothetical "engross".
    const forms = [...entry.forms].sort((a, b) => b.length - a.length);
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}-])(?:${forms.map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}-])`,
      'iu',
    );
    const m = pattern.exec(text);
    if (!m) continue;
    const start = m.index;
    const end = start + m[0].length;
    if (matches.some((o) => start < o.end && o.start < end)) continue;
    matches.push({ start, end, entry });
  }
  matches.sort((a, b) => a.start - b.start);

  const segments: Segment[] = [];
  let cursor = 0;
  for (const { start, end, entry } of matches) {
    if (start > cursor) segments.push(text.slice(cursor, start));
    segments.push({ entry, text: text.slice(start, end) });
    cursor = end;
  }
  if (cursor < text.length) segments.push(text.slice(cursor));
  return segments;
}
