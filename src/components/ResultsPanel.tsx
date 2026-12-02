import type { CaseResult, TestRunResult } from '../data/types';
import type { TypeDiagnostic } from '../runner/typecheck/checker';

function display(value: unknown): string {
  if (value === undefined) return '—';
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function CaseRow({ c }: { c: CaseResult }) {
  return (
    <li className={`case ${c.passed ? 'pass' : 'fail'}`}>
      <div className="case-head">
        <span className="case-icon">{c.passed ? '✓' : '✗'}</span>
        <span className="case-desc">{c.description}</span>
      </div>
      {!c.passed && (
        <div className="case-detail">
          {c.error ? (
            <pre className="case-error">{c.error}</pre>
          ) : (
            <table className="case-diff">
              <tbody>
                <tr>
                  <th>expected</th>
                  <td>{display(c.expected)}</td>
                </tr>
                <tr>
                  <th>actual</th>
                  <td>{display(c.actual)}</td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      )}
    </li>
  );
}

interface ResultsPanelProps {
  running: boolean;
  result: TestRunResult | null;
  /** TypeScript type errors for the run: shown, but they never fail it. */
  typeErrors?: TypeDiagnostic[] | null;
}

function TypeErrors({ errors }: { errors: TypeDiagnostic[] }) {
  return (
    <div className="type-errors" data-testid="type-errors">
      <p className="type-errors-label">
        Type errors ({errors.length}) — the tests still ran
      </p>
      <ul>
        {errors.map((d, i) => (
          <li key={i}>
            <span className="type-error-line">line {d.line}</span>{' '}
            <pre>{d.message}</pre>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ResultsPanel({
  running,
  result,
  typeErrors,
}: ResultsPanelProps) {
  if (running) {
    return (
      <div className="results">
        <p className="results-status">Running…</p>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="results">
        <p className="results-status muted">
          Write a solution and press Run (or ⌘/Ctrl+Enter).
        </p>
      </div>
    );
  }

  const passedCount = result.cases.filter((c) => c.passed).length;
  const total = result.cases.length;

  return (
    <div
      className="results"
      // "checked" once a TypeScript verdict (possibly empty) has arrived.
      data-typecheck={typeErrors ? 'checked' : undefined}
    >
      {result.runtimeError ? (
        <div className="runtime-error">
          <strong>Could not run your code:</strong>
          <pre>{result.runtimeError}</pre>
        </div>
      ) : (
        <>
          {result.passed ? (
            <div className="solved-banner" role="status">
              <span className="solved-banner-seal" aria-hidden="true">
                ❦
              </span>
              <span className="solved-banner-text">
                Solved — {passedCount}/{total} passed
                <span className="results-duration">
                  {' '}
                  · {result.durationMs.toFixed(1)} ms
                </span>
              </span>
            </div>
          ) : (
            <p className="results-summary fail">
              {passedCount}/{total} passed
              <span className="results-duration">
                {' '}
                · {result.durationMs.toFixed(1)} ms
              </span>
            </p>
          )}
          <ul className="case-list">
            {result.cases.map((c, i) => (
              <CaseRow key={i} c={c} />
            ))}
          </ul>
        </>
      )}

      {/* Only alongside executed cases: "the tests still ran" must be true. */}
      {!result.runtimeError && typeErrors && typeErrors.length > 0 && (
        <TypeErrors errors={typeErrors} />
      )}

      {result.stdout && result.stdout.length > 0 && (
        <div className="stdout">
          <p className="stdout-label">Console output</p>
          <pre>{result.stdout}</pre>
        </div>
      )}
    </div>
  );
}
