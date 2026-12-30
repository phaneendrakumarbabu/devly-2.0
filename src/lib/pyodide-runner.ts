/**
 * On-device Python execution via Pyodide (WebAssembly).
 * Code never leaves the browser when Local Python mode is active.
 */
declare global {
  interface Window {
    loadPyodide?: (opts: { indexURL: string }) => Promise<any>;
  }
}

const PYODIDE_INDEX = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
let pyodidePromise: Promise<any> | null = null;

async function ensurePyodide() {
  if (typeof window === 'undefined') throw new Error('Pyodide runs in the browser only.');
  if (pyodidePromise) return pyodidePromise;
  pyodidePromise = (async () => {
    if (!window.loadPyodide) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `${PYODIDE_INDEX}pyodide.js`;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Failed to load Pyodide runtime from CDN.'));
        document.head.appendChild(script);
      });
    }
    if (!window.loadPyodide) throw new Error('Pyodide loader unavailable.');
    return window.loadPyodide({ indexURL: PYODIDE_INDEX });
  })();
  return pyodidePromise;
}

export type LocalRunResult = {
  stdout: string;
  stderr: string;
  exitCode: number;
  language: string;
  version: string;
  memory: string;
  cpuTime: string;
};

export async function runPythonLocal(code: string, stdin = ''): Promise<LocalRunResult> {
  const t0 = performance.now();
  const pyodide = await ensurePyodide();
  const stdoutLines: string[] = [];
  const stderrLines: string[] = [];

  pyodide.setStdout({ batched: (line: string) => stdoutLines.push(line) });
  pyodide.setStderr({ batched: (line: string) => stderrLines.push(line) });

  // Provide stdin lines cleanly for input()
  const lines = stdin ? stdin.split(/\r?\n/) : [];
  let cursor = 0;
  pyodide.setStdin({
    stdin: () => (cursor < lines.length ? lines[cursor++] : null),
  });

  let exitCode = 0;
  try {
    await pyodide.runPythonAsync(code);
  } catch (err: any) {
    exitCode = 1;
    stderrLines.push(err?.message || String(err));
  }

  return {
    stdout: stdoutLines.join('\n'),
    stderr: stderrLines.join('\n'),
    exitCode,
    language: 'python',
    version: 'pyodide-wasm (local)',
    memory: 'in-browser',
    cpuTime: ((performance.now() - t0) / 1000).toFixed(2),
  };
}
