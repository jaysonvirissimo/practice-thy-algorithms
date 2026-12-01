// Ambient declaration for the single-source-of-truth JSON imported via the
// `@shared` Vite alias. Declaring the module here lets `tsc -b` type the import
// without pulling a file outside `src/` into the project's rootDir/include.
declare module '@shared/problems.json' {
  import type { RawEntry } from './types';
  const value: Record<string, RawEntry>;
  export default value;
}

declare module '@shared/glossary.json' {
  import type { GlossaryEntry } from './types';
  const value: Record<string, Omit<GlossaryEntry, 'key'>>;
  export default value;
}
