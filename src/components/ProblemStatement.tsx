import type { GlossaryEntry } from '../data/types';
import { GLOSSARY_LICENSE, glossaryId, segmentText } from '../data/glossary';

interface StatementProblem {
  title: string;
  description: string;
  /** Omitted for analysis problems, where it could give away an answer. */
  complexity?: string;
  /** A procedure to analyze (analysis problems only). */
  code?: string;
  /** Uncommon terms in the description, defined beneath it. */
  glossary?: GlossaryEntry[];
}

export default function ProblemStatement({
  problem,
}: {
  problem: StatementProblem;
}) {
  const glossary = problem.glossary ?? [];
  return (
    <article className="statement">
      <h2 className="statement-title">{problem.title}</h2>
      {problem.complexity && (
        <p className="statement-complexity">
          Target complexity: <code>{problem.complexity}</code>
        </p>
      )}
      <p className="statement-description">
        {segmentText(problem.description, glossary).map((seg, i) =>
          typeof seg === 'string' ? (
            seg
          ) : (
            <a key={i} className="gloss-term" href={`#${glossaryId(seg.entry)}`}>
              {seg.text}
            </a>
          ),
        )}
      </p>
      {problem.code && (
        <pre className="statement-code">
          <code>{problem.code}</code>
        </pre>
      )}
      {glossary.length > 0 && <Glossary entries={glossary} />}
    </article>
  );
}

function Glossary({ entries }: { entries: GlossaryEntry[] }) {
  return (
    <section className="glossary" aria-labelledby="glossary-heading">
      <h3 id="glossary-heading" className="glossary-heading rubric">
        Glossary
      </h3>
      <dl className="glossary-list">
        {entries.map((entry) => (
          <div key={entry.key} className="glossary-entry">
            <dt>
              <dfn id={glossaryId(entry)}>{entry.term}</dfn>
            </dt>
            <dd>
              <q cite={entry.source.url}>{entry.definition}</q>{' '}
              <small className="glossary-source">
                (
                <cite>
                  <a href={entry.source.url} rel="external noopener">
                    Wiktionary
                  </a>
                </cite>
                )
              </small>
            </dd>
          </div>
        ))}
      </dl>
      <footer>
        <small className="glossary-license muted">
          Definitions quoted from <cite>Wiktionary</cite> under{' '}
          <a href={GLOSSARY_LICENSE.url} rel="license external noopener">
            {GLOSSARY_LICENSE.name}
          </a>
          .
        </small>
      </footer>
    </section>
  );
}
