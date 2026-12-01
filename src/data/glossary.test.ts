import { describe, expect, it } from 'vitest';
import { GLOSSARY, resolveGlossary, segmentText } from './glossary';
import { ANALYSIS_PROBLEMS, PROBLEMS } from './problems';
import type { GlossaryEntry } from './types';

const entry = (key: string, forms: string[]): GlossaryEntry => ({
  key,
  term: key,
  forms,
  definition: `def of ${key}`,
  source: { url: `https://en.wiktionary.org/wiki/${key}` },
});

const marked = (text: string, entries: GlossaryEntry[]) =>
  segmentText(text, entries).flatMap((s) =>
    typeof s === 'string' ? [] : [s.text],
  );

describe('segmentText', () => {
  const folio = entry('folio', ['folio', 'folios']);

  it('marks only the first occurrence and preserves the rest of the text', () => {
    const text = 'Blank folios abound; each folio holds one entry.';
    const segs = segmentText(text, [folio]);
    expect(marked(text, [folio])).toEqual(['folios']);
    expect(segs.map((s) => (typeof s === 'string' ? s : s.text)).join('')).toBe(
      text,
    );
  });

  it('matches whole words only', () => {
    expect(marked('A portfolio, then a folio.', [folio])).toEqual(['folio']);
    expect(marked('folioed', [folio])).toEqual([]);
  });

  it('matches case-insensitively, keeping the original casing', () => {
    expect(marked('Folio one', [folio])).toEqual(['Folio']);
  });

  it('prefers the longest form and respects hyphenated words', () => {
    const engross = entry('engross', ['engross', 'engrossed']);
    expect(marked('to be engrossed on vellum', [engross])).toEqual([
      'engrossed',
    ]);
    const house = entry('counting-house', ['counting-house']);
    expect(marked('The counting-house of a firm', [house])).toEqual([
      'counting-house',
    ]);
    const roll = entry('roll', ['roll']);
    expect(marked('a roll-call, then the roll', [roll])).toEqual(['roll']);
  });

  it('orders segments by position regardless of entry order', () => {
    const a = entry('guild', ['guilds']);
    const b = entry('draper', ['drapers']);
    expect(marked("The drapers' and other guilds", [a, b])).toEqual([
      'drapers',
      'guilds',
    ]);
  });
});

describe('resolveGlossary', () => {
  it('throws on an unknown key', () => {
    expect(() => resolveGlossary(['no_such_term'], 'p')).toThrow(/no_such_term/);
  });

  it('returns undefined for no keys', () => {
    expect(resolveGlossary(undefined, 'p')).toBeUndefined();
    expect(resolveGlossary([], 'p')).toBeUndefined();
  });
});

describe('glossary data', () => {
  const all = [...PROBLEMS, ...ANALYSIS_PROBLEMS];

  it('every entry cites an English Wiktionary page and lists forms', () => {
    for (const [key, e] of Object.entries(GLOSSARY)) {
      expect(e.source.url, key).toMatch(/^https:\/\/en\.wiktionary\.org\/wiki\//);
      expect(e.forms.length, key).toBeGreaterThan(0);
      expect(e.definition.trim(), key).not.toBe('');
    }
  });

  it('every glossed term appears in its problem description', () => {
    for (const p of all) {
      for (const e of p.glossary ?? []) {
        expect(marked(p.description, [e]), `${p.key}: ${e.key}`).toHaveLength(1);
      }
    }
  });

  it('every glossary entry is used by at least one problem', () => {
    const used = new Set(all.flatMap((p) => (p.glossary ?? []).map((e) => e.key)));
    expect(Object.keys(GLOSSARY).filter((k) => !used.has(k))).toEqual([]);
  });
});
