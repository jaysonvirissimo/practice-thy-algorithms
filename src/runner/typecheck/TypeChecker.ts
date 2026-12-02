import type { TypecheckResponse } from '../protocol';
import type { TypeDiagnostic } from './checker';

/** Past this, a check is dropped (and the worker recycled) rather than awaited. */
export const CHECK_TIMEOUT_MS = 5000;

/**
 * Main-thread client for the persistent TypeScript checker worker. Checking is
 * advisory: it never blocks a run, and every failure (boot error, timeout)
 * resolves to `null`, meaning "no verdict" rather than "no errors".
 */
class TypeCheckerClient {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private seq = 0;

  /** Boot the worker and load the compiler; safe to call repeatedly. */
  init(): Promise<void> {
    if (this.ready) return this.ready;
    let worker: Worker;
    try {
      worker = new Worker(new URL('./typecheck.worker.ts', import.meta.url), {
        type: 'module',
      });
    } catch (err) {
      // No Worker support (e.g. jsdom): checking is simply unavailable.
      return Promise.reject(err);
    }
    this.worker = worker;
    this.ready = new Promise<void>((resolve, reject) => {
      const onMessage = (e: MessageEvent<TypecheckResponse>) => {
        if (e.data.type === 'ready') {
          worker.removeEventListener('message', onMessage);
          resolve();
        } else if (e.data.type === 'init-error') {
          worker.removeEventListener('message', onMessage);
          reject(new Error(e.data.message));
        }
      };
      worker.addEventListener('message', onMessage);
      worker.onerror = (ev) =>
        reject(new Error(ev.message || 'Type checker failed to load'));
      worker.postMessage({ type: 'init' });
    });
    // Reset on failure so a later call re-spawns cleanly.
    this.ready.catch(() => this.dispose());
    return this.ready;
  }

  /** Diagnostics for `code` against `signature`, or null when unavailable. */
  async check(code: string, signature: string): Promise<TypeDiagnostic[] | null> {
    try {
      await this.init();
    } catch {
      return null;
    }
    const worker = this.worker;
    if (!worker) return null;
    const requestId = ++this.seq;

    return new Promise((resolve) => {
      const cleanup = () => worker.removeEventListener('message', onMessage);
      const timer = setTimeout(() => {
        cleanup();
        // A wedged checker can only be stopped by terminating it.
        this.dispose();
        resolve(null);
      }, CHECK_TIMEOUT_MS);
      const onMessage = (e: MessageEvent<TypecheckResponse>) => {
        if (e.data.type !== 'diagnostics' || e.data.requestId !== requestId) return;
        clearTimeout(timer);
        cleanup();
        resolve(e.data.diagnostics);
      };
      worker.addEventListener('message', onMessage);
      worker.postMessage({ type: 'check', requestId, code, signature });
    });
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
  }
}

/** The app's single checker (one compiler instance is plenty). */
export const typeChecker = new TypeCheckerClient();
