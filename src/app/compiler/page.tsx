'use client';

import React, { useState, useRef, useEffect } from 'react';
import { MentorPanel } from '@/components/mentor-panel';
import { runPythonLocal } from '@/lib/pyodide-runner';
import type { Case } from '@/lib/mentor';
import { ProtectedRoute } from '@/components/protected-route';
import Editor from '@monaco-editor/react';
import {
  Play, ChevronDown, Terminal, Clock, Cpu, Zap,
  CheckCircle2, XCircle, RotateCcw, Code2, Brain,
  Copy, CheckCheck, AlignJustify, Lightbulb, Sparkles,
  Users, Share2, Target, Trophy, HelpCircle, HeartPulse
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import {
  getComplexityAnalysis,
  getCodeEvaluation,
  healCodeWithError,
  getInlineSuggestion,
  generateDailyPuzzle
} from '@/app/compiler-actions';
import type { ComplexityOutput, EvaluateOutput, HealOutput } from '@/app/compiler-actions';
import { useAuth } from '@/contexts/auth-context';
import { recordRun, recordAnalysis, recordPuzzleSolved } from '@/lib/user-stats';
import { db } from '@/lib/firebase';
import { doc, getDoc, setDoc, updateDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { useSearchParams, useRouter } from 'next/navigation';
import confetti from 'canvas-confetti';


// ── Language definitions ──────────────────────────────────────────────────
const LANGUAGES = [
  { id: 'cpp',        label: 'C++',        template: `#include <iostream>\nusing namespace std;\n\nint main() {\n    // Write your code here\n\n    return 0;\n}` },
  { id: 'c',          label: 'C',          template: `#include <stdio.h>\n\nint main() {\n    // Write your code here\n\n    return 0;\n}` },
  { id: 'java',       label: 'Java',       template: `public class Main {\n    public static void main(String[] args) {\n        // Write your code here\n    }\n}` },
  { id: 'python',     label: 'Python',     template: `# Write your code here\nprint("Hello, World!")` },
  { id: 'javascript', label: 'JavaScript', template: `// Write your code here\nconsole.log("Hello, World!");` },
  { id: 'typescript', label: 'TypeScript', template: `// Write your code here\nconst greet = (name: string): string => \`Hello, \${name}!\`;\nconsole.log(greet("World"));` },
  { id: 'go',         label: 'Go',         template: `package main\n\nimport "fmt"\n\nfunc main() {\n    // Write your code here\n    fmt.Println("Hello, World!")\n}` },
  { id: 'rust',       label: 'Rust',       template: `fn main() {\n    // Write your code here\n    println!("Hello, World!");\n}` },
  { id: 'ruby',       label: 'Ruby',       template: `# Write your code here\nputs "Hello, World!"` },
  { id: 'php',        label: 'PHP',        template: `<?php\n// Write your code here\necho "Hello, World!";\n?>` },
  { id: 'csharp',     label: 'C#',         template: `using System;\n\nclass Program {\n    static void Main() {\n        // Write your code here\n        Console.WriteLine("Hello, World!");\n    }\n}` },
  { id: 'swift',      label: 'Swift',      template: `import Foundation\n// Write your code here\nprint("Hello, World!")` },
  { id: 'bash',       label: 'Bash',       template: `#!/bin/bash\n# Write your code here\necho "Hello, World!"` },
  { id: 'lua',        label: 'Lua',        template: `-- Write your code here\nprint("Hello, World!")` },
  { id: 'r',          label: 'R',          template: `# Write your code here\ncat("Hello, World!\\n")` },
  { id: 'dart',       label: 'Dart',       template: `void main() {\n  // Write your code here\n  print('Hello, World!');\n}` },
  { id: 'haskell',    label: 'Haskell',    template: `main :: IO ()\n-- Write your code here\nmain = putStrLn "Hello, World!"` },
  { id: 'elixir',     label: 'Elixir',     template: `# Write your code here\nIO.puts "Hello, World!"` },
  { id: 'scala',      label: 'Scala',      template: `object Main extends App {\n  // Write your code here\n  println("Hello, World!")\n}` },
] as const;

type LangId = typeof LANGUAGES[number]['id'];

interface RunResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  language: string;
  version: string;
  elapsed?: number;
  cpuTime?: string;
  memory?: string;
}

// CodeEditor component removed in favor of Monaco Editor

// ── Main compiler page ────────────────────────────────────────────────────
function CompilerContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const roomId = searchParams.get('room');
  const { toast } = useToast();
  const { user } = useAuth();
  const uid = user?.uid;
  const firstName = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Developer';

  const [langId, setLangId] = useState<LangId>('cpp');
  const [code, setCode] = useState<string>(LANGUAGES.find(l => l.id === 'cpp')!.template);
  const [stdin, setStdin] = useState('');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [error, setError] = useState('');
  const [langOpen, setLangOpen] = useState(false);
  const [aiTools, setAiTools] = useState(true);
  const [aiEvaluate, setAiEvaluate] = useState(true);
  const [copied, setCopied] = useState(false);
  const [isDark, setIsDark] = useState(true);

  const [activeTab, setActiveTab] = useState<'console' | 'complexity' | 'evaluation' | 'arena'>('console');
  
  const [complexity, setComplexity] = useState<ComplexityOutput | null>(null);
  const [complexityLoading, setComplexityLoading] = useState(false);
  
  const [evaluation, setEvaluation] = useState<EvaluateOutput | null>(null);
  const [evaluationLoading, setEvaluationLoading] = useState(false);

  // AI Compiler Doctor state
  const [healExplanation, setHealExplanation] = useState<string | null>(null);
  const [healLine, setHealLine] = useState<number>(0);
  const [healCorrectedCode, setHealCorrectedCode] = useState<string | null>(null);
  const [healLoading, setHealLoading] = useState(false);

  // Self-Healing Execution Loop states
  const [selfHealingEnabled, setSelfHealingEnabled] = useState(false);
  const [localPython, setLocalPython] = useState(false);
  const [mentorCase, setMentorCase] = useState<Case | null>(null);
  const [selfHealLoading, setSelfHealLoading] = useState(false);
  const [selfHealData, setSelfHealData] = useState<{
    explanation: string;
    correctedCode: string;
    originalCode: string;
    verificationResult: RunResult | null;
  } | null>(null);

  // Daily AI Algorithm Arena state
  const [puzzle, setPuzzle] = useState<{
    title: string;
    description: string;
    template: string;
    testCases: { input: string; expectedOutput: string }[];
  } | null>(null);
  const [puzzleLoading, setPuzzleLoading] = useState(false);
  const [puzzleSubmitting, setPuzzleSubmitting] = useState(false);
  const [testCaseResults, setTestCaseResults] = useState<{
    input: string;
    expectedOutput: string;
    got?: string;
    passed?: boolean;
    loading?: boolean;
  }[]>([]);
  const [puzzlePassed, setPuzzlePassed] = useState(false);
  
  // Monaco & Copilot references
  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  const [editorMounted, setEditorMounted] = useState(false);
  const [copilotEnabled, setCopilotEnabled] = useState(true);
  const [copilotStatus, setCopilotStatus] = useState<'Ready' | 'Loading' | 'Limit' | 'OFF'>('Ready');
  const inlineProviderRef = useRef<any>(null);

  // Multiplayer Collab Room states
  const [roomActive, setRoomActive] = useState(false);
  const [roomUsers, setRoomUsers] = useState<any[]>([]);
  const isIncomingUpdate = useRef(false);

  function handleEditorDidMount(editor: any, monaco: any) {
    editorRef.current = editor;
    monacoRef.current = monaco;
    setEditorMounted(true);
  }

  // Copilot Autocomplete Inline completions provider registration effect
  useEffect(() => {
    if (!editorRef.current || !monacoRef.current || !editorMounted) return;
    const monaco = monacoRef.current;

    // Clean up previous registration
    if (inlineProviderRef.current) {
      inlineProviderRef.current.dispose();
      inlineProviderRef.current = null;
    }

    if (!copilotEnabled) {
      setCopilotStatus('OFF');
      return;
    }

    setCopilotStatus('Ready');

    // Register provider
    inlineProviderRef.current = monaco.languages.registerInlineCompletionsProvider(langId, {
      provideInlineCompletions: async (model: any, position: any, context: any, token: any) => {
        // Debounce: wait 750ms and cancel if keystroke triggers before wait finishes
        await new Promise((resolve) => setTimeout(resolve, 750));
        if (token.isCancellationRequested) {
          return { items: [] };
        }

        // Quota limits check (10/min, 200/day)
        const now = Date.now();
        const minStr = sessionStorage.getItem('copilot_min_queries') || '[]';
        let minQueries: number[] = JSON.parse(minStr);
        minQueries = minQueries.filter(t => now - t < 60000);

        if (minQueries.length >= 10) {
          setCopilotStatus('Limit');
          return { items: [] };
        }

        const dayStr = localStorage.getItem('copilot_day_queries') || '[]';
        let dayQueries: number[] = JSON.parse(dayStr);
        dayQueries = dayQueries.filter(t => now - t < 86400000);

        if (dayQueries.length >= 200) {
          setCopilotStatus('Limit');
          return { items: [] };
        }

        // Context parsing: 20 lines before and after
        const textBefore = model.getValueInRange({
          startLineNumber: Math.max(1, position.lineNumber - 20),
          startColumn: 1,
          endLineNumber: position.lineNumber,
          endColumn: position.column
        });

        const textAfter = model.getValueInRange({
          startLineNumber: position.lineNumber,
          startColumn: position.column,
          endLineNumber: Math.min(model.getLineCount(), position.lineNumber + 20),
          endColumn: model.getLineMaxColumn(Math.min(model.getLineCount(), position.lineNumber + 20))
        });

        // Track request timestamp
        minQueries.push(now);
        dayQueries.push(now);
        sessionStorage.setItem('copilot_min_queries', JSON.stringify(minQueries));
        localStorage.setItem('copilot_day_queries', JSON.stringify(dayQueries));

        setCopilotStatus('Loading');
        try {
          const res = await getInlineSuggestion(textBefore, textAfter, langId);
          setCopilotStatus('Ready');
          
          if (res.error || !res.data?.suggestion) {
            return { items: [] };
          }
          
          return {
            items: [
              {
                insertText: res.data.suggestion,
                range: new monaco.Range(position.lineNumber, position.column, position.lineNumber, position.column)
              }
            ]
          };
        } catch (e) {
          setCopilotStatus('Ready');
          return { items: [] };
        }
      },
      freeInlineCompletions: () => {}
    });

    return () => {
      if (inlineProviderRef.current) {
        inlineProviderRef.current.dispose();
        inlineProviderRef.current = null;
      }
    };
  }, [langId, copilotEnabled, editorMounted]);

  // ── Multiplayer Collaboration Room Syncing ──────────────────────────────────
  useEffect(() => {
    if (!uid || !roomId || !editorMounted || !db) return;
    setRoomActive(true);

    const docRef = doc(db, 'collabRooms', roomId);

    const joinRoom = async () => {
      try {
        const snap = await getDoc(docRef);
        if (!snap.exists()) {
          await setDoc(docRef, {
            code,
            language: langId,
            updatedBy: uid,
            updatedAt: serverTimestamp(),
            users: {
              [uid]: { name: firstName, lastActive: Date.now() }
            }
          });
        } else {
          const roomData = snap.data();
          if (roomData.code !== code) {
            isIncomingUpdate.current = true;
            setCode(roomData.code);
          }
          if (roomData.language !== langId) {
            setLangId(roomData.language);
          }
        }
      } catch (err) {
        console.error('[Collab Join Room Error]', err);
      }
    };

    joinRoom();

    const unsub = onSnapshot(docRef, (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      
      if (data.updatedBy !== uid) {
        if (data.code !== code) {
          isIncomingUpdate.current = true;
          setCode(data.code);
        }
        if (data.language !== langId) {
          setLangId(data.language);
        }
        if (data.result) {
          try {
            setResult(JSON.parse(data.result));
          } catch {}
        }
        if (data.error) {
          setError(data.error);
        }
      }

      const usersList = Object.entries(data.users || {}).map(([id, u]: any) => ({
        uid: id,
        name: u.name,
        cursor: u.cursor
      }));
      setRoomUsers(usersList);
    });

    // Monaco Cursor Listener
    const disposable = editorRef.current.onDidChangeCursorPosition((e: any) => {
      updateDoc(docRef, {
        [`users.${uid}.cursor`]: { line: e.position.lineNumber, column: e.position.column },
        [`users.${uid}.lastActive`]: Date.now()
      }).catch(() => {});
    });

    return () => {
      setRoomActive(false);
      unsub();
      disposable.dispose();
    };
  }, [roomId, uid, editorMounted]);

  // Sync local changes back to Firestore
  useEffect(() => {
    if (!roomId || !uid || !db || !roomActive) return;
    if (isIncomingUpdate.current) {
      isIncomingUpdate.current = false;
      return;
    }

    const docRef = doc(db, 'collabRooms', roomId);
    const delayDebounce = setTimeout(() => {
      updateDoc(docRef, {
        code,
        language: langId,
        updatedBy: uid,
        updatedAt: serverTimestamp()
      }).catch(() => {});
    }, 400);

    return () => clearTimeout(delayDebounce);
  }, [code, langId, roomId, uid, roomActive]);

  // Render multiplayer cursors in Monaco
  useEffect(() => {
    if (!editorRef.current || !monacoRef.current || !roomActive) return;
    const editor = editorRef.current;
    const monaco = monacoRef.current;

    const otherUsers = roomUsers.filter(u => u.uid !== uid && u.cursor);
    
    const newDecorations = otherUsers.map(u => {
      return {
        range: new monaco.Range(u.cursor.line, u.cursor.column, u.cursor.line, u.cursor.column + 1),
        options: {
          className: 'border-l-2 border-purple-500 bg-purple-500/10 animate-pulse',
          hoverMessage: { value: `Collab Partner: ${u.name}` }
        }
      };
    });

    editor.oldCollabDecorations = editor.deltaDecorations(editor.oldCollabDecorations || [], newDecorations);
  }, [roomUsers, roomActive]);

  // Monaco error line decoration effect
  useEffect(() => {
    if (!editorRef.current || !monacoRef.current) return;
    const editor = editorRef.current;
    const monaco = monacoRef.current;

    const oldDecorations = editor.oldDecorations || [];
    
    let newDecorations: any[] = [];
    if (healLine > 0) {
      newDecorations = [
        {
          range: new monaco.Range(healLine, 1, healLine, 1),
          options: {
            isWholeLine: true,
            className: 'bg-red-500/10 border-l-4 border-red-500',
            glyphMarginClassName: 'text-red-500',
            hoverMessage: { value: healExplanation || 'Compiler error line' }
          }
        }
      ];
      editor.revealLineInCenter(healLine);
    }
    
    editor.oldDecorations = editor.deltaDecorations(oldDecorations, newDecorations);
  }, [healLine, healExplanation]);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.attributeName === 'class') {
          setIsDark(document.documentElement.classList.contains('dark'));
        }
      });
    });
    observer.observe(document.documentElement, { attributes: true });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const isPreset = searchParams.get('preset') === 'true';
    if (isPreset) {
      const presetCode = localStorage.getItem('compiler_preset_code');
      const presetLang = localStorage.getItem('compiler_preset_lang');
      if (presetCode) {
        setCode(presetCode);
        localStorage.removeItem('compiler_preset_code');
      }
      if (presetLang) {
        setLangId(presetLang as any);
        localStorage.removeItem('compiler_preset_lang');
      }
      toast({
        title: "✨ Preset Loaded!",
        description: `Boilerplate template loaded in editor.`,
      });
      router.replace('/compiler');
    }
  }, [searchParams, router, toast]);

  const handleLangChange = (id: LangId) => {
    setLangId(id);
    setCode(LANGUAGES.find(l => l.id === id)!.template);
    setResult(null);
    setMentorCase(null);
    setError('');
    setLangOpen(false);
    setComplexity(null);
    setEvaluation(null);
    setHealExplanation(null);
    setHealLine(0);
    setHealCorrectedCode(null);
    setActiveTab('console');
    setPuzzle(null);
    setTestCaseResults([]);
    setPuzzlePassed(false);
  };

  const handleAiEvaluate = async () => {
    if (!code.trim() || evaluationLoading) return;
    setEvaluationLoading(true);
    setActiveTab('evaluation');
    toast({
      title: "AI Reviewing Code...",
      description: "Please wait while our AI analyzes your code for best practices.",
    });
    
    try {
      const res = await getCodeEvaluation(code, langId);
      if (res.error) {
        toast({
          title: "Evaluation Failed",
          description: res.error,
          variant: "destructive",
        });
      } else if (res.data) {
        setEvaluation(res.data);
        // Track this analysis + score in Firestore
        if (uid) recordAnalysis(uid, res.data.score);
        toast({
          title: "✨ AI Code Review Complete",
          description: `Score: ${res.data.score}/100 | Grade: ${res.data.grade}`,
        });
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "An unexpected error occurred during evaluation.",
        variant: "destructive",
      });
    } finally {
      setEvaluationLoading(false);
    }
  };

  const handleHealCode = async () => {
    const errorText = error || result?.stderr;
    if (!errorText || healLoading) return;
    setHealLoading(true);
    toast({
      title: "Calling AI Compiler Doctor...",
      description: "Diagnosing error and generating fix.",
    });
    try {
      const res = await healCodeWithError(code, errorText, langId);
      if (res.error) {
        toast({
          title: "Healing Failed",
          description: res.error,
          variant: "destructive",
        });
      } else if (res.data) {
        setHealExplanation(res.data.explanation);
        setHealLine(res.data.line);
        setHealCorrectedCode(res.data.correctedCode);
        toast({
          title: "✨ Bug Diagnosed!",
          description: res.data.explanation,
        });
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "An unexpected error occurred during healing.",
        variant: "destructive",
      });
    } finally {
      setHealLoading(false);
    }
  };

  const runSelfHealingLoop = async (originalCode: string, errorText: string, t0: number) => {
    setSelfHealLoading(true);
    toast({
      title: "🩺 Self-Healing Active",
      description: "Analyzing error and writing a patch...",
    });

    try {
      // Step 1: Diagnose using Devly AI
      const healRes = await healCodeWithError(originalCode, errorText, langId);
      if (healRes.error || !healRes.data) {
        throw new Error(healRes.error || "Diagnosis failed");
      }

      const { explanation, line, correctedCode } = healRes.data;
      setHealExplanation(explanation);
      setHealLine(line);
      setHealCorrectedCode(correctedCode);

      toast({
        title: "🔍 Diagnosis Complete",
        description: "Testing patch in sandboxed compiler...",
      });

      // Step 2: Test compile the corrected code automatically
      const compileRes = await fetch('/api/compiler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: correctedCode, language: langId, stdin }),
      });
      const compileJson = await compileRes.json();

      const compileSuccess = !compileJson.error && compileJson.exitCode === 0 && (!compileJson.stderr || compileJson.stderr.trim().length === 0);

      if (compileSuccess) {
        // Successfully self-healed!
        const verificationResult = { ...compileJson, elapsed: Date.now() - t0 };
        setSelfHealData({
          explanation,
          correctedCode,
          originalCode,
          verificationResult
        });
        toast({
          title: "🟢 Self-Healing Succeeded!",
          description: "Successfully patched and verified code execution!",
        });
      } else {
        // AI corrected code failed to compile
        toast({
          title: "🟡 Self-Healing Unverified",
          description: "Patch proposed, but it failed verification.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      console.error("[Self-Healing Loop Error]", err);
      toast({
        title: "🔴 Self-Healing Failed",
        description: err.message || "An error occurred during verification.",
        variant: "destructive",
      });
    } finally {
      setSelfHealLoading(false);
    }
  };

  // Global Ctrl+Enter / Cmd+Enter shortcut to run code
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !running && code.trim()) {
        e.preventDefault();
        void handleRun();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [running, code, langId, stdin, localPython]);

  const handleRun = async () => {
    if (!code.trim()) return;
    setRunning(true);
    setResult(null);
    setMentorCase(null);
    setError('');
    setHealExplanation(null);
    setHealLine(0);
    setHealCorrectedCode(null);
    setSelfHealData(null);
    setActiveTab('console');
    const t0 = Date.now();
    try {
      const json = langId === 'python' && localPython
        ? await runPythonLocal(code, stdin)
        : await (await fetch('/api/compiler', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code, language: langId, stdin }),
          })).json();
      if (json.error) {
        setError(json.error);
        if (roomId && db) {
          updateDoc(doc(db, 'collabRooms', roomId), {
            error: json.error,
            updatedBy: uid
          }).catch(() => {});
        }
      } else {
        const runRes = { ...json, elapsed: Date.now() - t0 };
        setResult(runRes);
        if (roomId && db) {
          updateDoc(doc(db, 'collabRooms', roomId), {
            result: JSON.stringify(runRes),
            error: '',
            updatedBy: uid
          }).catch(() => {});
        }
        // Track this run in Firestore
        if (uid) recordRun(uid, langId);

        // If execution returned a compilation or runtime error
        const hasError = runRes.exitCode !== 0 || (runRes.stderr && runRes.stderr.trim().length > 0);
        if (hasError) {
          setMentorCase({ id: crypto.randomUUID(), language: langId, code,
            diagnostic: runRes.stderr || 'Execution failed with exit code ' + runRes.exitCode });
        }
        if (hasError && selfHealingEnabled) {
          await runSelfHealingLoop(code, runRes.stderr || `Execution failed with exit code ${runRes.exitCode}`, t0);
        } else if (!hasError && aiEvaluate) {
          handleAiEvaluate();
        }
      }
    } catch (err: any) {
      const errMsg = err.message || 'Failed to connect to compiler service';
      setError(errMsg);
      if (roomId && db) {
        updateDoc(doc(db, 'collabRooms', roomId), {
          error: errMsg,
          updatedBy: uid
        }).catch(() => {});
      }
    } finally {
      setRunning(false);
    }
  };

  const handleStartCollab = () => {
    const id = Math.random().toString(36).substring(2, 9);
    router.push(`/compiler?room=${id}`);
    toast({
      title: "Collab Room Created!",
      description: "Share the URL with your partner to start real-time multiplayer coding.",
    });
  };

  const handleReset = () => {
    if (puzzle) {
      setCode(puzzle.template);
      setTestCaseResults(puzzle.testCases.map(tc => ({
        ...tc,
        passed: undefined,
        got: undefined,
        loading: false
      })));
      setPuzzlePassed(false);
    } else {
      setCode(LANGUAGES.find(l => l.id === langId)!.template);
    }
    setResult(null);
    setMentorCase(null);
    setError('');
    setStdin('');
    setComplexity(null);
    setEvaluation(null);
    setHealExplanation(null);
    setHealLine(0);
    setHealCorrectedCode(null);
    setActiveTab('console');
  };

  const handleGeneratePuzzle = async () => {
    if (puzzleLoading) return;
    setPuzzleLoading(true);
    toast({
      title: "Generating Daily Puzzle...",
      description: "Our AI is crafting a custom programming challenge for you.",
    });
    try {
      const res = await generateDailyPuzzle(langId);
      if (res.error) {
        toast({
          title: "Generation Failed",
          description: res.error,
          variant: "destructive",
        });
      } else if (res.data) {
        setPuzzle(res.data);
        setCode(res.data.template);
        setTestCaseResults(res.data.testCases.map(tc => ({
          ...tc,
          passed: undefined,
          got: undefined,
          loading: false
        })));
        setPuzzlePassed(false);
        setActiveTab('arena');
        toast({
          title: "✨ Daily Puzzle Loaded!",
          description: `Challenge: "${res.data.title}" has been loaded. Solve it to earn 100 XP!`,
        });
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "An unexpected error occurred while generating the puzzle.",
        variant: "destructive",
      });
    } finally {
      setPuzzleLoading(false);
    }
  };

  const handleSubmitPuzzle = async () => {
    if (!puzzle || puzzleSubmitting) return;
    setPuzzleSubmitting(true);
    setPuzzlePassed(false);

    // Initial state: clear previous runs
    const initialResults = puzzle.testCases.map(tc => ({
      ...tc,
      passed: undefined,
      got: undefined,
      loading: false
    }));
    setTestCaseResults(initialResults);

    let allPassed = true;

    // Run test cases sequentially
    for (let i = 0; i < puzzle.testCases.length; i++) {
      // Set current test case as loading
      setTestCaseResults(prev => prev.map((tc, idx) => idx === i ? { ...tc, loading: true } : tc));

      const testCase = puzzle.testCases[i];
      try {
        const res = await fetch('/api/compiler', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, language: langId, stdin: testCase.input }),
        });
        const json = await res.json();
        
        const got = (json.stdout || '').trim();
        const expected = testCase.expectedOutput.trim();
        const passed = !json.error && !json.stderr && (got === expected);

        if (!passed) {
          allPassed = false;
        }

        const outputGot = json.error || json.stderr || got;

        setTestCaseResults(prev => prev.map((tc, idx) => idx === i ? {
          ...tc,
          loading: false,
          got: outputGot,
          passed
        } : tc));

      } catch (err: any) {
        allPassed = false;
        setTestCaseResults(prev => prev.map((tc, idx) => idx === i ? {
          ...tc,
          loading: false,
          got: err.message || 'Error executing program',
          passed: false
        } : tc));
      }
    }

    if (allPassed) {
      confetti({
        particleCount: 150,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#71717a', '#e4e4e7', '#ec4899', '#d4d4d8', '#f59e0b']
      });
      setPuzzlePassed(true);
      if (uid) {
        await recordPuzzleSolved(uid);
      }
      toast({
        title: "🏆 Challenge Solved!",
        description: "All 5 test cases passed successfully! You earned +100 XP!",
      });
    } else {
      toast({
        title: "❌ Verification Failed",
        description: "Some test cases failed. Review the results and try again.",
        variant: "destructive",
      });
    }

    setPuzzleSubmitting(false);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleComplexity = async () => {
    if (!code.trim() || complexityLoading) return;
    setComplexityLoading(true);
    setActiveTab('complexity');
    toast({
      title: "Analyzing Complexity...",
      description: "Our AI is analyzing your code's time and space complexity.",
    });
    
    try {
      const res = await getComplexityAnalysis(code, langId);
      if (res.error) {
        toast({
          title: "Analysis Failed",
          description: res.error,
          variant: "destructive",
        });
      } else if (res.data) {
        setComplexity(res.data);
        toast({
          title: "Complexity Analysis Complete",
          description: `Time: ${res.data.timeComplexity} | Space: ${res.data.spaceComplexity}`,
        });
      }
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "An unexpected error occurred during complexity analysis.",
        variant: "destructive",
      });
    } finally {
      setComplexityLoading(false);
    }
  };

  const currentLang = LANGUAGES.find(l => l.id === langId)!;
  const success = result ? result.exitCode === 0 : null;

  return (
    <ProtectedRoute>
      <div className="flex flex-col bg-gray-100 dark:bg-black" style={{ height: 'calc(100vh - 64px)' }}>
        <div className="flex flex-1 gap-3 p-3 overflow-hidden">

          {/* ── LEFT: Code Editor Panel ── */}
          <div className="flex-1 flex flex-col rounded-2xl overflow-hidden border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#0a0a0a] shadow-sm min-w-0">
            {/* Editor toolbar */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-neutral-800 bg-white dark:bg-[#0a0a0a]">
              <Code2 className="h-4 w-4 text-indigo-500" />
              <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">Code Editor</span>
              {/* IntelliSense badge */}
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200">
                <Zap className="h-2.5 w-2.5 text-indigo-500" />
                <span className="text-[10px] font-semibold text-indigo-600">IntelliSense</span>
              </div>

              <div className="flex-1" />

              {/* Multiplayer Collab controls */}
              {roomId ? (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-zinc-400/10 text-zinc-700 dark:text-zinc-200 border border-zinc-400/20">
                    <Users className="h-3.5 w-3.5" />
                    <span>Collab: {roomUsers.length} online</span>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(window.location.href);
                      toast({
                        title: "Link Copied!",
                        description: "Share this link with a peer to code together.",
                      });
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-gray-500 hover:bg-gray-150 dark:hover:bg-neutral-800 border border-gray-200 dark:border-neutral-800 transition-colors"
                  >
                    <Share2 className="h-3.5 w-3.5" /> Invite
                  </button>
                </div>
              ) : (
                <button
                  onClick={handleStartCollab}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800/50 transition-colors"
                >
                  <Users className="h-3.5 w-3.5" /> Collab
                </button>
              )}

              {/* Snippets */}
              <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-neutral-800 border border-gray-200 dark:border-neutral-800 transition-colors">
                <AlignJustify className="h-3 w-3" /> Snippets
              </button>

              {/* Language selector */}
              <div className="relative">
                <button
                  id="language-selector-btn"
                  onClick={() => setLangOpen(o => !o)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#0a0a0a] text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-neutral-900 transition-colors min-w-[110px] justify-between"
                >
                  {currentLang.label}
                  <ChevronDown className={`h-3.5 w-3.5 text-gray-400 transition-transform ${langOpen ? 'rotate-180' : ''}`} />
                </button>
                {langOpen && (
                  <div className="absolute top-full right-0 mt-1 z-50 w-44 rounded-xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#0a0a0a] shadow-xl overflow-hidden animate-scale-in">
                    <div className="max-h-72 overflow-y-auto py-1">
                      {LANGUAGES.map(lang => (
                        <button
                          key={lang.id}
                          onClick={() => handleLangChange(lang.id)}
                          className={`w-full text-left px-3 py-2 text-sm hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors flex items-center justify-between ${langId === lang.id ? 'text-indigo-600 dark:text-indigo-400 font-semibold bg-indigo-50/50 dark:bg-indigo-900/20' : 'text-gray-600 dark:text-gray-300'}`}
                        >
                          {lang.label}
                          {langId === lang.id && <CheckCircle2 className="h-3.5 w-3.5 text-indigo-500" />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Code textarea using Monaco */}
            <div className="flex-1 min-h-[400px] w-full">
              <Editor
                height="100%"
                language={langId}
                theme={isDark ? 'vs-dark' : 'light'}
                value={code}
                onChange={(v) => setCode(v || '')}
                onMount={handleEditorDidMount}
                options={{
                  minimap: { enabled: false },
                  fontSize: 14,
                  wordWrap: 'on',
                  padding: { top: 16 },
                  fontFamily: 'var(--font-mono)',
                  scrollBeyondLastLine: false,
                  inlineSuggest: { enabled: true },
                  quickSuggestions: { other: true, comments: true, strings: true }
                }}
                loading={<div className="flex items-center justify-center h-full text-sm text-gray-500">Loading editor...</div>}
              />
            </div>

            {/* Bottom toolbar */}
            <div className="flex items-center gap-2 px-4 py-3 border-t border-gray-100 dark:border-neutral-800 bg-white dark:bg-[#0a0a0a]">
              {/* Reset */}
              <button
                id="reset-btn"
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-neutral-800 border border-gray-200 dark:border-neutral-800 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>

              {/* AI Tools toggle */}
              <button
                id="ai-tools-btn"
                onClick={() => setAiTools(o => !o)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border transition-colors ${aiTools ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800/50' : 'text-gray-500 dark:text-gray-400 border-gray-200 dark:border-neutral-800 hover:bg-gray-100 dark:hover:bg-neutral-800'}`}
              >
                <Brain className="h-3.5 w-3.5" /> AI Tools: {aiTools ? 'ON' : 'OFF'}
              </button>

              {/* Devly Copilot Autocomplete toggle */}
              <button
                id="copilot-btn"
                onClick={() => setCopilotEnabled(o => !o)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border transition-colors ${copilotEnabled ? 'bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800/50' : 'text-gray-500 dark:text-gray-400 border-gray-200 dark:border-neutral-800 hover:bg-gray-100 dark:hover:bg-neutral-800'}`}
                title="Ghost-text code recommendations as you type (750ms pause)"
              >
                <Sparkles className="h-3.5 w-3.5 text-purple-500" />
                <span>Copilot: {copilotStatus}</span>
              </button>

              {/* Self-Healing Execution Loop toggle */}
              <button
                id="self-healing-btn"
                onClick={() => setSelfHealingEnabled(o => !o)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border transition-colors ${selfHealingEnabled ? 'bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800/50' : 'text-gray-500 dark:text-gray-400 border-gray-200 dark:border-neutral-800 hover:bg-gray-100 dark:hover:bg-neutral-800'}`}
                title="Automatically diagnose and test fixes if code compilation fails"
              >
                <HeartPulse className={`h-3.5 w-3.5 text-red-500 ${selfHealingEnabled ? 'animate-pulse' : ''}`} />
                <span>Self-Heal: {selfHealingEnabled ? 'ON' : 'OFF'}</span>
              </button>

              <div className="flex-1" />

              {/* Copy */}
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-neutral-800 border border-gray-200 dark:border-neutral-800 transition-colors"
              >
                {copied ? <CheckCheck className="h-3.5 w-3.5 text-zinc-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>

              {/* Complexity */}
              <button
                id="complexity-btn"
                onClick={handleComplexity}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/50 bg-indigo-50/50 dark:bg-indigo-900/20 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 transition-colors"
              >
                <Zap className="h-3.5 w-3.5" /> Complexity
              </button>

              {/* AI Evaluate */}
              <button
                id="ai-evaluate-btn"
                onClick={handleAiEvaluate}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/50 bg-indigo-50/50 dark:bg-indigo-900/20 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 transition-colors"
              >
                <Lightbulb className="h-3.5 w-3.5" /> AI Evaluate
              </button>

              {/* Run Code */}
              <button
                id="run-code-btn"
                onClick={handleRun}
                disabled={running || !code.trim()}
                className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-bold text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: running ? '#818cf8' : 'linear-gradient(135deg, #71717a, #4f46e5)' }}
              >
                {running
                  ? <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <Play className="h-3.5 w-3.5 fill-white" />}
                {running ? 'Running…' : 'Run Code'}
              </button>
              {langId === 'python' && (
                <button
                  type="button"
                  onClick={() => setLocalPython(v => !v)}
                  title="Run Python on-device via Pyodide WebAssembly (code stays in your browser)"
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                    localPython
                      ? 'bg-zinc-400/15 border-zinc-400/50 text-zinc-900 dark:text-zinc-200'
                      : 'border-gray-200 dark:border-neutral-700 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  {localPython ? 'Local Pyodide: ON' : 'Local Pyodide'}
                </button>
              )}
            </div>
            {/* Compact IDE Status Bar */}
            <div className="flex items-center justify-between gap-2 px-4 py-1.5 border-t border-[var(--border)] bg-[var(--muted)]/50 text-[11px] font-mono text-[var(--muted-foreground)]">
              <div className="flex items-center gap-3">
                <span className="font-semibold text-[var(--foreground)]">{langId}</span>
                <span className={langId === 'python' && localPython ? 'text-zinc-700 dark:text-zinc-200' : ''}>
                  {langId === 'python' && localPython ? '● Pyodide WASM (on-device)' : '● JDoodle Sandbox'}
                </span>
                {roomId && <span className="text-zinc-800 dark:text-zinc-300">Room: {roomId}</span>}
              </div>
              <div className="flex items-center gap-3">
                {result && (result.cpuTime || result.elapsed !== undefined) && (
                  <span>
                    {result.cpuTime ? `${result.cpuTime}s` : `${result.elapsed}ms`}
                    {result.memory ? ` · ${result.memory}` : ''}
                  </span>
                )}
                <span className="hidden sm:inline">Ctrl+Enter to run</span>
              </div>
            </div>
          </div>

          {/* ── RIGHT: Input + Output panels ── */}
          <div className="flex flex-col gap-3 w-80 xl:w-96 flex-shrink-0">
            {/* Input panel */}
            <div className="rounded-2xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#0a0a0a] shadow-sm overflow-hidden" style={{ flex: '0 0 auto', height: '220px' }}>
              <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100 dark:border-neutral-800">
                <Terminal className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">Input</span>
              </div>
              <textarea
                id="stdin-input"
                value={stdin}
                onChange={e => setStdin(e.target.value)}
                placeholder="Enter your input here... (Optional)"
                className="w-full h-[calc(100%-44px)] resize-none px-4 py-3 text-sm text-gray-700 dark:text-gray-300 focus:outline-none placeholder-gray-400 dark:placeholder-gray-600"
                style={{ background: 'transparent', fontFamily: 'var(--font-mono)' }}
              />
            </div>

            {/* Output panel */}
            <div className="flex-1 rounded-2xl border border-gray-200 dark:border-neutral-800 bg-white dark:bg-[#0a0a0a] shadow-sm overflow-hidden flex flex-col">
              {/* Tab Header bar */}
              <div className="flex border-b border-gray-100 dark:border-neutral-800 bg-white dark:bg-[#0a0a0a]">
                <button
                  onClick={() => setActiveTab('console')}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold border-b-2 transition-all ${activeTab === 'console' ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                >
                  <Terminal className="h-3.5 w-3.5" />
                  <span>Console</span>
                </button>
                <button
                  onClick={() => {
                    setActiveTab('complexity');
                    if (!complexity && !complexityLoading) {
                      handleComplexity();
                    }
                  }}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold border-b-2 transition-all ${activeTab === 'complexity' ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>Complexity</span>
                </button>
                <button
                  onClick={() => {
                    setActiveTab('evaluation');
                    if (!evaluation && !evaluationLoading) {
                      handleAiEvaluate();
                    }
                  }}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold border-b-2 transition-all ${activeTab === 'evaluation' ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>AI Review</span>
                </button>
                <button
                  onClick={() => setActiveTab('arena')}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold border-b-2 transition-all ${activeTab === 'arena' ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400' : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`}
                >
                  <Target className="h-3.5 w-3.5" />
                  <span>Arena</span>
                </button>
              </div>

              {/* Status bar (Console tab only) */}
              {activeTab === 'console' && (
                <div className="flex items-center gap-2 px-4 py-2 border-b border-gray-100 dark:border-neutral-800 bg-gray-50/50 dark:bg-[#0a0a0a]">
                  <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-gray-100 dark:bg-neutral-800 text-xs text-gray-500 dark:text-gray-400">
                    <Clock className="h-3 w-3" />
                    <span>{result?.elapsed ? `${result.elapsed}ms` : 'N/A'}</span>
                  </div>
                  <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-gray-100 dark:bg-neutral-800 text-xs text-gray-500 dark:text-gray-400">
                    <Cpu className="h-3 w-3" />
                    <span>N/A</span>
                  </div>
                  <div
                    className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${aiEvaluate ? 'bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400' : 'bg-gray-100 dark:bg-neutral-800 text-gray-500 dark:text-gray-400'}`}
                    onClick={() => setAiEvaluate(o => !o)}
                  >
                    <Lightbulb className="h-3 w-3" />
                    <span>AI Evaluate: {aiEvaluate ? 'ON' : 'OFF'}</span>
                  </div>
                </div>
              )}

              {/* Tab Content Panel */}
              <div className="flex-1 overflow-y-auto min-h-0 flex flex-col">
                {/* ── CONSOLE TAB ── */}
                {activeTab === 'console' && (
                  <div className="flex-1 p-4 font-mono text-sm leading-relaxed overflow-y-auto">
                    {running && (
                      <div className="flex items-center gap-2 text-indigo-500 text-sm animate-fade-in font-sans">
                        <div className="h-3.5 w-3.5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                        Executing…
                      </div>
                    )}
                    {!running && error && (
                      <div className="text-red-500 text-sm whitespace-pre-wrap animate-fade-in">
                        <p className="text-xs text-red-400 mb-1 font-sans">Error</p>
                        {error}
                      </div>
                    )}
                    {!running && result && (
                      <div className="animate-fade-in">
                        <p className="text-xs text-gray-400 dark:text-gray-500 mb-2 font-sans">Standard Output:</p>
                        {result.stdout ? (
                          <pre className="text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap font-mono">{result.stdout}</pre>
                        ) : (
                          <p className="text-sm text-gray-400 dark:text-gray-600 italic font-mono">(no output)</p>
                        )}
                        {result.stderr && (
                          <div className="mt-3 pt-3 border-t border-gray-100 dark:border-neutral-800">
                            <p className="text-xs text-red-400 dark:text-red-500 mb-1 font-sans">Stderr:</p>
                            <pre className="text-sm text-red-500 dark:text-red-400 whitespace-pre-wrap font-mono">{result.stderr}</pre>
                          </div>
                        )}
                      </div>
                    )}
                    {!running && !result && !error && (
                      <p className="text-sm text-gray-400 dark:text-gray-600 font-mono italic">Your output will appear here.</p>
                    )}

                    {!running && mentorCase && mentorCase.language === langId && (
                      <div className="mt-4 p-4 rounded-xl border border-zinc-500/30 font-sans">
                        <h2 className="mb-3 text-base font-semibold">Coding mentor · Last run</h2>
                        {mentorCase.code === code ? <MentorPanel key={mentorCase.id} current={mentorCase}/> :
                          <p>The editor has changed. Run your code again to refresh the hints.</p>}
                      </div>
                    )}

                    {/* Self-Healing Execution Loop Active loader */}
                    {selfHealLoading && (
                      <div className="mt-4 p-4 rounded-xl border border-indigo-500/20 bg-indigo-50/5 dark:bg-indigo-950/10 space-y-2 font-sans animate-pulse">
                        <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                          <HeartPulse className="h-4 w-4 text-red-500 animate-pulse" />
                          <span className="text-sm font-semibold">Self-Healing Loop Active...</span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          Devly is diagnosing the compile error and verifying the proposed fix in the compiler sandbox...
                        </p>
                      </div>
                    )}

                    {/* Self-Healing Success Panel */}
                    {!running && !selfHealLoading && selfHealData && (
                      <div className="mt-4 p-4 rounded-xl border border-zinc-400/30 bg-zinc-400/5 dark:bg-sky-950/10 space-y-3 font-sans animate-fade-in">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-200">
                            <HeartPulse className="h-4 w-4 text-zinc-400 animate-pulse" />
                            <span className="text-sm font-bold">Self-Healing Succeeded!</span>
                          </div>
                          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-zinc-400/10 border border-zinc-400/20 text-[10px] font-bold text-zinc-700 dark:text-zinc-200">
                            Verified Working
                          </div>
                        </div>
                        <div className="text-xs text-gray-700 dark:text-gray-300 space-y-2 border-t border-sky-200/20 dark:border-sky-950/20 pt-3">
                          <p><strong>Diagnosis:</strong> {selfHealData.explanation}</p>
                          <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1">
                            The AI suggested code correction was successfully tested and executed on the compiler.
                          </p>
                          
                          {/* Verification Output preview */}
                          {selfHealData.verificationResult && (
                            <div className="p-2.5 rounded-lg bg-gray-50 dark:bg-neutral-900 border border-gray-150 dark:border-neutral-800 font-mono text-[10px] leading-normal text-gray-800 dark:text-gray-200">
                              <p className="text-[9px] font-sans font-bold text-gray-400 uppercase tracking-wider mb-1">Sandbox verified output:</p>
                              {selfHealData.verificationResult.stdout.trim() ? (
                                <pre className="whitespace-pre-wrap">{selfHealData.verificationResult.stdout.trim()}</pre>
                              ) : (
                                <span className="italic opacity-60">(no stdout output)</span>
                              )}
                            </div>
                          )}

                          <div className="flex gap-2 mt-3">
                            <button
                              onClick={() => {
                                setCode(selfHealData.correctedCode);
                                setSelfHealData(null);
                                setHealExplanation(null);
                                setHealLine(0);
                                setHealCorrectedCode(null);
                                toast({
                                  title: "Fix Applied!",
                                  description: "The AI corrected code has been loaded into your editor.",
                                });
                              }}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-zinc-800 hover:bg-zinc-700 dark:bg-zinc-200 dark:text-zinc-950 dark:hover:bg-white transition-colors shadow-sm"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Apply Verified Patch
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* AI Compiler Doctor ("Heal with AI") Panel */}
                    {!running && !selfHealLoading && !selfHealData && (error || (result && result.stderr)) && (
                      <div className="mt-4 p-4 rounded-xl border border-red-500/20 dark:border-red-500/10 bg-red-500/5 space-y-3 font-sans">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                            <Brain className="h-4 w-4" />
                            <span className="text-sm font-semibold">Compiler Doctor</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              id="compiler-ask-mentor-btn"
                              type="button"
                              onClick={() => {
                                try {
                                  sessionStorage.setItem(
                                    'devly-mentor-handoff',
                                    JSON.stringify({
                                      language: langId,
                                      code,
                                      diagnostic: error || result?.stderr || '',
                                    }),
                                  );
                                } catch {
                                  // Ignore storage errors
                                }
                                router.push('/mentor?from=compiler');
                              }}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-zinc-500/40 bg-zinc-400 dark:bg-zinc-300/10 text-zinc-900 dark:text-zinc-200 hover:bg-zinc-400 dark:bg-zinc-300/20 transition-colors"
                            >
                              <Lightbulb className="h-3.5 w-3.5" />
                              Ask Mentor
                            </button>
                            <button
                              id="compiler-heal-btn"
                              onClick={handleHealCode}
                              disabled={healLoading}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-all bg-gradient-to-r from-red-500 to-amber-500 hover:brightness-110 hover:-translate-y-0.5 disabled:opacity-50"
                            >
                              {healLoading ? (
                                <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <Zap className="h-3.5 w-3.5 fill-white" />
                              )}
                              {healLoading ? 'Diagnosing...' : 'Heal with AI'}
                            </button>
                          </div>
                        </div>

                        {healExplanation && (
                          <div className="text-xs text-gray-700 dark:text-gray-300 space-y-2 border-t border-red-200/20 dark:border-red-950/20 pt-3">
                            <p><strong className="text-red-500">Diagnosis:</strong> {healExplanation}</p>
                            {healLine > 0 && (
                              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                                Error highlighted on line <span className="font-bold text-red-400 font-mono">{healLine}</span> in your editor.
                              </p>
                            )}
                            {healCorrectedCode && (
                              <button
                                onClick={() => {
                                  setCode(healCorrectedCode);
                                  setHealExplanation(null);
                                  setHealLine(0);
                                  setHealCorrectedCode(null);
                                  toast({
                                    title: "Fix Applied!",
                                    description: "The AI corrected code has been loaded into your editor.",
                                  });
                                }}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-zinc-900 dark:text-zinc-200 border border-sky-200 dark:border-sky-800 bg-zinc-400/10 hover:bg-zinc-400/20 transition-all mt-2"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Apply Code Fix
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* ── COMPLEXITY TAB ── */}
                {activeTab === 'complexity' && (
                  <div className="flex-1 p-4 space-y-4 overflow-y-auto">
                    {complexityLoading && (
                      <div className="flex flex-col items-center justify-center h-full gap-2 text-indigo-500 text-sm animate-fade-in">
                        <div className="h-6 w-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                        Analyzing complexity…
                      </div>
                    )}
                    {!complexityLoading && !complexity && (
                      <div className="flex flex-col items-center justify-center h-full text-center text-gray-400 dark:text-neutral-600 p-4">
                        <Zap className="h-8 w-8 mb-2 opacity-55 text-indigo-500" />
                        <p className="text-sm font-semibold">No Complexity Data</p>
                        <p className="text-xs mt-1">Click the "Complexity" button below the editor to analyze your code.</p>
                      </div>
                    )}
                    {!complexityLoading && complexity && (
                      <div className="space-y-4 animate-fade-in text-sm">
                        {/* Big-O Badges */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="p-3 rounded-xl border border-indigo-100 dark:border-indigo-950 bg-indigo-50/30 dark:bg-indigo-950/20 text-center">
                            <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-wider block mb-1">Time Complexity</span>
                            <span className="text-lg font-extrabold text-indigo-600 dark:text-indigo-400 font-mono">{complexity.timeComplexity}</span>
                          </div>
                          <div className="p-3 rounded-xl border border-purple-100 dark:border-purple-950 bg-purple-50/30 dark:bg-purple-950/20 text-center">
                            <span className="text-[10px] font-bold text-purple-500 uppercase tracking-wider block mb-1">Space Complexity</span>
                            <span className="text-lg font-extrabold text-purple-600 dark:text-purple-400 font-mono">{complexity.spaceComplexity}</span>
                          </div>
                        </div>
                        
                        {/* Explanations */}
                        <div className="space-y-3 pt-2">
                          <div>
                            <h4 className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Time Explanation</h4>
                            <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 leading-relaxed">{complexity.timeExplanation}</p>
                          </div>
                          <div className="border-t border-gray-100 dark:border-neutral-900 pt-3">
                            <h4 className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Space Explanation</h4>
                            <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 leading-relaxed">{complexity.spaceExplanation}</p>
                          </div>
                        </div>

                        {/* Tips */}
                        {complexity.tips && complexity.tips.length > 0 && (
                          <div className="border-t border-gray-100 dark:border-neutral-900 pt-3">
                            <h4 className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">Optimization Tips</h4>
                            <ul className="space-y-1.5">
                              {complexity.tips.map((tip, idx) => (
                                <li key={idx} className="flex gap-2 text-xs text-gray-600 dark:text-gray-400">
                                  <CheckCircle2 className="h-4 w-4 text-zinc-400 shrink-0 mt-0.5" />
                                  <span className="leading-relaxed">{tip}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* ── AI REVIEW TAB ── */}
                {activeTab === 'evaluation' && (
                  <div className="flex-1 p-4 space-y-4 overflow-y-auto">
                    {evaluationLoading && (
                      <div className="flex flex-col items-center justify-center h-full gap-2 text-indigo-500 text-sm animate-fade-in">
                        <div className="h-6 w-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                        Reviewing code…
                      </div>
                    )}
                    {!evaluationLoading && !evaluation && (
                      <div className="flex flex-col items-center justify-center h-full text-center text-gray-400 dark:text-neutral-600 p-4">
                        <Lightbulb className="h-8 w-8 mb-2 opacity-55 text-indigo-500" />
                        <p className="text-sm font-semibold">No Review Available</p>
                        <p className="text-xs mt-1">Click the "AI Evaluate" button below the editor to run a comprehensive code review.</p>
                      </div>
                    )}
                    {!evaluationLoading && evaluation && (
                      <div className="space-y-4 animate-fade-in text-sm">
                        {/* Grade and Score Card */}
                        <div className="flex items-center gap-4 p-3 rounded-xl border border-indigo-500/20 bg-indigo-50/10 dark:bg-indigo-950/10">
                          {/* Grade Badge */}
                          <div className="w-12 h-12 rounded-xl flex flex-col items-center justify-center border-2 border-zinc-400/30 bg-zinc-400/5 select-none shrink-0">
                            <span className="text-2xl font-black text-zinc-400">{evaluation.grade}</span>
                          </div>
                          <div className="flex-1">
                            <div className="flex items-baseline gap-1">
                              <span className="text-2xl font-extrabold text-[var(--foreground)]">{evaluation.score}</span>
                              <span className="text-xs text-[var(--muted-foreground)]">/ 100</span>
                            </div>
                            <p className="text-xs text-[var(--muted-foreground)] font-semibold uppercase tracking-wider mt-0.5">Code Quality Score</p>
                          </div>
                        </div>

                        {/* Summary */}
                        <div>
                          <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed italic">
                            "{evaluation.summary}"
                          </p>
                        </div>

                        {/* Quality Metrics */}
                        <div className="space-y-2.5 pt-2 border-t border-gray-100 dark:border-neutral-900">
                          <h4 className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Metrics</h4>
                          <div className="space-y-2">
                            {[
                              { label: 'Readability', value: evaluation.readability },
                              { label: 'Efficiency', value: evaluation.efficiency },
                              { label: 'Best Practices', value: evaluation.bestPractices }
                            ].map((metric) => (
                              <div key={metric.label} className="space-y-1">
                                <div className="flex justify-between text-xs font-medium">
                                  <span className="text-gray-600 dark:text-gray-400">{metric.label}</span>
                                  <span className="text-gray-800 dark:text-gray-200">{metric.value}/10</span>
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-gray-100 dark:bg-neutral-800 overflow-hidden">
                                  <div
                                    className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                                    style={{ width: `${metric.value * 10}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Strengths */}
                        {evaluation.strengths && evaluation.strengths.length > 0 && (
                          <div className="border-t border-gray-100 dark:border-neutral-900 pt-3">
                            <h4 className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">Key Strengths</h4>
                            <ul className="space-y-1.5">
                              {evaluation.strengths.map((str, idx) => (
                                <li key={idx} className="flex gap-2 text-xs text-gray-600 dark:text-gray-400">
                                  <CheckCircle2 className="h-4 w-4 text-zinc-400 shrink-0 mt-0.5" />
                                  <span className="leading-relaxed">{str}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Improvements */}
                        {evaluation.improvements && evaluation.improvements.length > 0 && (
                          <div className="border-t border-gray-100 dark:border-neutral-900 pt-3">
                            <h4 className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-2">Suggested Fixes</h4>
                            <div className="space-y-2.5">
                              {evaluation.improvements.map((imp, idx) => (
                                <div key={idx} className="p-3 rounded-xl border border-amber-100 dark:border-amber-950/50 bg-amber-50/20 dark:bg-amber-950/10 space-y-1.5">
                                  <div className="flex gap-1.5 items-start">
                                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 mt-1.5" />
                                    <p className="text-xs font-semibold text-amber-800 dark:text-amber-400">{imp.issue}</p>
                                  </div>
                                  <p className="text-[11px] text-gray-600 dark:text-gray-400 pl-3 leading-relaxed">
                                    <strong className="text-indigo-600 dark:text-indigo-400">Fix: </strong>
                                    {imp.fix}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* ── ALGORITHM ARENA TAB ── */}
                {activeTab === 'arena' && (
                  <div className="flex-1 p-4 space-y-4 overflow-y-auto">
                    {puzzleLoading && (
                      <div className="flex flex-col items-center justify-center h-full gap-2 text-indigo-500 text-sm animate-fade-in py-12">
                        <div className="h-6 w-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                        <span className="font-semibold">Generating your challenge...</span>
                      </div>
                    )}
                    
                    {!puzzleLoading && !puzzle && (
                      <div className="flex flex-col items-center justify-center h-full text-center p-6 space-y-4">
                        <div className="p-4 bg-indigo-50 dark:bg-indigo-950/20 rounded-full border border-indigo-100 dark:border-indigo-900/50">
                          <Target className="h-8 w-8 text-indigo-500" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-gray-800 dark:text-gray-200">Daily AI Algorithm Arena</h4>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 max-w-[280px] leading-relaxed">
                            Generate a customized code puzzle in <span className="font-bold text-indigo-500 uppercase">{langId}</span>. Pass all 5 test cases to score 100 XP!
                          </p>
                        </div>
                        <button
                          onClick={handleGeneratePuzzle}
                          className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 transition-colors shadow-sm"
                        >
                          Generate Puzzle
                        </button>
                      </div>
                    )}

                    {!puzzleLoading && puzzle && (
                      <div className="space-y-4 animate-fade-in text-sm pb-6">
                        {/* Puzzle Title */}
                        <div className="p-3.5 rounded-xl border border-indigo-500/20 bg-indigo-50/10 dark:bg-indigo-950/10">
                          <div className="flex items-center justify-between">
                            <h3 className="font-bold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                              <Trophy className="h-4 w-4 text-amber-500" />
                              {puzzle.title}
                            </h3>
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/25 text-indigo-600 dark:text-indigo-400">
                              {langId}
                            </span>
                          </div>
                        </div>

                        {/* Description (Details Drawer Style) */}
                        <div className="border border-gray-100 dark:border-neutral-800 rounded-xl overflow-hidden bg-gray-50/30 dark:bg-neutral-900/10">
                          <div className="px-3 py-2 bg-gray-50/80 dark:bg-neutral-900/50 border-b border-gray-100 dark:border-neutral-900 flex items-center justify-between">
                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1">
                              <HelpCircle className="h-3.5 w-3.5" /> Problem Description
                            </span>
                          </div>
                          <div className="p-3.5 text-xs text-gray-600 dark:text-gray-400 space-y-2 leading-relaxed max-h-[160px] overflow-y-auto whitespace-pre-wrap font-sans">
                            {puzzle.description}
                          </div>
                        </div>

                        {/* Submit Button */}
                        <button
                          onClick={handleSubmitPuzzle}
                          disabled={puzzleSubmitting}
                          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-extrabold text-white bg-gradient-to-r from-indigo-500 to-purple-500 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition-all animate-pulse"
                        >
                          {puzzleSubmitting ? (
                            <>
                              <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              <span>Running Test Cases...</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5 fill-white" />
                              <span>Verify & Submit Solution</span>
                            </>
                          )}
                        </button>

                        {/* Test Cases Results */}
                        <div className="space-y-2 pt-2 border-t border-gray-150 dark:border-neutral-900">
                          <h4 className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">Test Cases Validation</h4>
                          
                          <div className="space-y-2">
                            {testCaseResults.map((tc, idx) => (
                              <div key={idx} className="p-3 rounded-xl border border-gray-100 dark:border-neutral-900/80 bg-white dark:bg-[#080808] text-[11px] space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-gray-600 dark:text-gray-400">Test Case #{idx + 1}</span>
                                  {tc.loading ? (
                                    <div className="h-3.5 w-3.5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                                  ) : tc.passed === true ? (
                                    <span className="flex items-center gap-1 text-[10px] font-bold text-zinc-400">
                                      <CheckCircle2 className="h-3.5 w-3.5" /> Passed
                                    </span>
                                  ) : tc.passed === false ? (
                                    <span className="flex items-center gap-1 text-[10px] font-bold text-red-500">
                                      <XCircle className="h-3.5 w-3.5" /> Failed
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold text-gray-400">Pending</span>
                                  )}
                                </div>
                                <div className="space-y-1 bg-gray-50/50 dark:bg-neutral-950/40 p-2 rounded-lg font-mono text-[10px] leading-relaxed">
                                  <p className="truncate"><strong className="text-gray-400 dark:text-neutral-500">Input:</strong> {tc.input}</p>
                                  <p className="truncate"><strong className="text-gray-400 dark:text-neutral-500">Expected:</strong> {tc.expectedOutput}</p>
                                  {tc.got !== undefined && (
                                    <p className="truncate text-gray-700 dark:text-gray-300"><strong className="text-gray-400 dark:text-neutral-500">Got:</strong> {tc.got}</p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Victory Banner */}
                        {puzzlePassed && (
                          <div className="p-4 rounded-xl border border-zinc-400/20 bg-zinc-400/10 text-zinc-700 dark:text-zinc-200 text-center font-bold animate-pulse text-xs space-y-1">
                            <p className="text-sm">🎉 Challenge Solved!</p>
                            <p className="font-semibold opacity-80">You earned +100 XP and daily streak progress!</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}

export default function CompilerPage() {
  return (
    <React.Suspense fallback={<div className="flex items-center justify-center h-screen text-sm text-gray-500 bg-gray-50 dark:bg-black">Loading Compiler...</div>}>
      <CompilerContent />
    </React.Suspense>
  );
}

