import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  Language,
  LanguageRunner,
  Problem,
  TestRunResult,
} from '../data/types';
import {
  isSolved,
  lastLanguage,
  loadCode,
  loadVimPref,
  markSolved,
  saveCode,
  saveLastLanguage,
  saveVimPref,
} from '../data/storage';
import ProblemStatement from './ProblemStatement';
import Hints from './Hints';
import LanguageSelector from './LanguageSelector';
import Editor, { type EditorHandle } from './Editor';
import PredefinedTypes from './PredefinedTypes';
import ResultsPanel from './ResultsPanel';
import { typeChecker } from '../runner/typecheck/TypeChecker';
import type { TypeDiagnostic } from '../runner/typecheck/checker';

const SAVE_DEBOUNCE_MS = 400;

const LANG_LABEL: Record<Language, string> = {
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  ruby: 'Ruby',
  python: 'Python',
};

interface WorkspaceProps {
  problem: Problem;
  getRunner: (language: Language) => LanguageRunner;
  onBack: () => void;
}

export default function Workspace({
  problem,
  getRunner,
  onBack,
}: WorkspaceProps) {
  // Resolve the initial language once (Workspace remounts per problem.key).
  const initialLangRef = useRef<Language | null>(null);
  if (initialLangRef.current === null) {
    initialLangRef.current = lastLanguage() ?? 'javascript';
  }
  const initialLang = initialLangRef.current;

  const [language, setLanguage] = useState<Language>(initialLang);
  const [code, setCode] = useState(
    () =>
      loadCode(problem.key, initialLang) ??
      problem.languages[initialLang].signatureTemplate,
  );
  const [vimEnabled, setVimEnabled] = useState(() => loadVimPref());
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<TestRunResult | null>(null);
  // TypeScript only: the last run's type errors (advisory; null = no verdict).
  const [typeErrors, setTypeErrors] = useState<TypeDiagnostic[] | null>(null);
  const runSeq = useRef(0);
  const [solved, setSolved] = useState(() => isSolved(problem.key));
  const [runtimeLoading, setRuntimeLoading] = useState<
    Partial<Record<Language, boolean>>
  >({});
  const [runtimeError, setRuntimeError] = useState<
    Partial<Record<Language, string>>
  >({});
  const editorRef = useRef<EditorHandle>(null);

  // Stable refs so the editor's Mod-Enter keymap / debounce always see latest.
  const codeRef = useRef(code);
  codeRef.current = code;
  const languageRef = useRef(language);
  languageRef.current = language;
  const runningRef = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Boot a WASM runtime (Ruby/Python). JS/TS run natively; TS warms up its
  // type checker in the background, which never gates Run.
  const ensureRuntime = useCallback(
    (lang: Language) => {
      if (lang === 'typescript') typeChecker.init().catch(() => {});
      if (lang === 'javascript' || lang === 'typescript') return;
      setRuntimeError((e) => ({ ...e, [lang]: undefined }));
      setRuntimeLoading((l) => ({ ...l, [lang]: true }));
      getRunner(lang)
        .init()
        .then(() => setRuntimeLoading((l) => ({ ...l, [lang]: false })))
        .catch((err: unknown) => {
          setRuntimeLoading((l) => ({ ...l, [lang]: false }));
          setRuntimeError((e) => ({
            ...e,
            [lang]: err instanceof Error ? err.message : String(err),
          }));
        });
    },
    [getRunner],
  );

  const flushSave = useCallback(() => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    saveCode(problem.key, languageRef.current, codeRef.current);
  }, [problem.key]);

  const onCodeChange = useCallback(
    (value: string) => {
      setCode(value);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        saveCode(problem.key, languageRef.current, value);
        saveTimer.current = null;
      }, SAVE_DEBOUNCE_MS);
    },
    [problem.key],
  );

  // Boot the runtime eagerly if we resumed into Ruby/Python; flush on unmount.
  useEffect(() => {
    ensureRuntime(initialLang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => flushSave(), [flushSave]);

  const run = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setRunning(true);
    const seq = ++runSeq.current;
    setTypeErrors(null);
    if (languageRef.current === 'typescript') {
      // Checked alongside the run, never in its way: results show at once and
      // type errors join them when the checker answers.
      typeChecker
        .check(codeRef.current, problem.languages.typescript.signature)
        .then((found) => {
          if (seq === runSeq.current) setTypeErrors(found);
        });
    }
    try {
      const res = await getRunner(languageRef.current).run(
        codeRef.current,
        problem,
      );
      setResult(res);
      if (res.passed) {
        markSolved(problem.key, languageRef.current);
        setSolved(true);
      }
    } finally {
      runningRef.current = false;
      setRunning(false);
    }
  }, [getRunner, problem]);

  const changeLanguage = (next: Language) => {
    if (next === language) return;
    flushSave(); // persist outgoing language's code (languageRef still = old)
    setLanguage(next);
    const seed =
      loadCode(problem.key, next) ?? problem.languages[next].signatureTemplate;
    setCode(seed);
    editorRef.current?.reset(seed);
    setResult(null);
    runSeq.current++;
    setTypeErrors(null);
    saveLastLanguage(next);
    ensureRuntime(next);
  };

  const reset = () => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const seed = problem.languages[language].signatureTemplate;
    editorRef.current?.reset(seed);
    setCode(seed);
    setResult(null);
    runSeq.current++;
    setTypeErrors(null);
    saveCode(problem.key, language, seed);
  };

  const runDisabled = running || !!runtimeLoading[language];

  return (
    <section className="workspace">
      <div className="workspace-pane statement-pane">
        <button className="link-button" onClick={onBack}>
          ← All problems
        </button>
        {solved && (
          <span className="solved-seal inline" title="Solved">
            ✓ Solved
          </span>
        )}
        <ProblemStatement problem={problem} />
        <Hints problemKey={problem.key} hints={problem.hints} />
      </div>

      <div className="workspace-pane editor-pane">
        <div className="editor-toolbar">
          <LanguageSelector
            language={language}
            onChange={changeLanguage}
            loading={runtimeLoading}
          />
          <div className="toolbar-actions">
            <label className="vim-toggle">
              <input
                type="checkbox"
                checked={vimEnabled}
                onChange={(e) => {
                  setVimEnabled(e.target.checked);
                  saveVimPref(e.target.checked);
                }}
              />
              Vim
            </label>
            <button className="ghost-button" onClick={reset}>
              Reset
            </button>
            <button
              className="run-button"
              onClick={run}
              disabled={runDisabled}
              data-testid="run-button"
            >
              {running ? 'Running…' : 'Run ▶'}
            </button>
          </div>
        </div>

        {runtimeLoading[language] && (
          <p className="ruby-loading" data-testid="runtime-loading">
            Summoning the {LANG_LABEL[language]} runtime… (one-time download)
          </p>
        )}
        {runtimeError[language] && (
          <p className="ruby-error">
            {LANG_LABEL[language]} runtime failed to load:{' '}
            {runtimeError[language]}
          </p>
        )}

        <PredefinedTypes problem={problem} language={language} />

        <Editor
          ref={editorRef}
          initialValue={code}
          onChange={onCodeChange}
          onRun={run}
          vimEnabled={vimEnabled}
          language={language}
          typeCheckSignature={
            language === 'typescript'
              ? problem.languages.typescript.signature
              : null
          }
        />

        <ResultsPanel
          running={running}
          result={result}
          typeErrors={typeErrors}
        />
      </div>
    </section>
  );
}
