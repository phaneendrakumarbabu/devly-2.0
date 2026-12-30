'use server';

import { generateWithRetryAndFallback } from '@/ai/helpers/generateWithRetryAndFallback';
import { z } from 'zod';
import { handleAiError } from '@/ai/error-handler';

const MAX_CHARS = 3000;

function trimCode(code: string) {
  return code.length > MAX_CHARS
    ? code.slice(0, MAX_CHARS) + '\n// ...(truncated)'
    : code;
}

// ── Complexity Analysis ────────────────────────────────────────────────────
export type ComplexityOutput = {
  timeComplexity:   string;
  spaceComplexity:  string;
  timeExplanation:  string;
  spaceExplanation: string;
  tips:             string[];
};

const ComplexityOutputSchema = z.object({
  timeComplexity: z.string().describe('Big-O string e.g. "O(n²)"'),
  spaceComplexity: z.string().describe('Big-O string e.g. "O(n)"'),
  timeExplanation: z.string().describe('One sentence explanation of the time complexity'),
  spaceExplanation: z.string().describe('One sentence explanation of the space complexity'),
  tips: z.array(z.string()).max(3).describe('Array of max 3 short optimization tips under 12 words each'),
});

export async function getComplexityAnalysis(
  code: string,
  language: string,
): Promise<{ data?: ComplexityOutput; error?: string }> {
  try {
    const response = await generateWithRetryAndFallback({
      task: 'coding',
      config: { maxOutputTokens: 400 },
      prompt: `Analyse the time and space complexity of this ${language} code.
\`\`\`
${trimCode(code)}
\`\`\``,
      output: {
        schema: ComplexityOutputSchema,
      },
    });

    if (!response.output) {
      throw new Error('AI returned invalid JSON structure.');
    }

    const parsed = response.output;
    return {
      data: {
        timeComplexity:   parsed.timeComplexity   || 'Unknown',
        spaceComplexity:  parsed.spaceComplexity  || 'Unknown',
        timeExplanation:  parsed.timeExplanation  || '',
        spaceExplanation: parsed.spaceExplanation || '',
        tips:             Array.isArray(parsed.tips) ? parsed.tips.slice(0, 3) : [],
      },
    };
  } catch (e: any) {
    try {
      handleAiError(e, 'Complexity');
    } catch (formattedError: any) {
      return { error: formattedError.message };
    }
  }
}

// ── AI Evaluate ────────────────────────────────────────────────────────────
export type EvaluateOutput = {
  score:        number;
  grade:        string;
  summary:      string;
  strengths:    string[];
  improvements: { issue: string; fix: string }[];
  readability:  number;
  efficiency:   number;
  bestPractices: number;
};

const EvaluateImprovementSchema = z.object({
  issue: z.string().describe('Issue description under 8 words'),
  fix: z.string().describe('Fix description under 12 words'),
});

const EvaluateOutputSchema = z.object({
  score: z.number().min(0).max(100).describe('Integer score 0-100'),
  grade: z.enum(['A+', 'A', 'B', 'C', 'D', 'F']).describe('Grade string'),
  summary: z.string().describe('2 sentences max summary of the code evaluation'),
  strengths: z.array(z.string()).max(3).describe('Array of max 3 strength strings under 10 words each'),
  improvements: z.array(EvaluateImprovementSchema).max(3).describe('Array of max 3 improvements'),
  readability: z.number().min(0).max(10).describe('Readability score 0-10'),
  efficiency: z.number().min(0).max(10).describe('Efficiency score 0-10'),
  bestPractices: z.number().min(0).max(10).describe('Best practices score 0-10'),
});

export async function getCodeEvaluation(
  code: string,
  language: string,
): Promise<{ data?: EvaluateOutput; error?: string }> {
  try {
    const response = await generateWithRetryAndFallback({
      task: 'coding',
      config: { maxOutputTokens: 700 },
      prompt: `You are a senior ${language} developer. Evaluate this code briefly.
\`\`\`
${trimCode(code)}
\`\`\``,
      output: {
        schema: EvaluateOutputSchema,
      },
    });

    if (!response.output) {
      throw new Error('AI returned invalid JSON structure.');
    }

    const parsed = response.output;
    return {
      data: {
        score:        Number(parsed.score)        || 50,
        grade:        parsed.grade                || 'C',
        summary:      parsed.summary              || '',
        strengths:    Array.isArray(parsed.strengths)    ? parsed.strengths.slice(0, 3)    : [],
        improvements: Array.isArray(parsed.improvements) ? parsed.improvements.slice(0, 3) : [],
        readability:  Number(parsed.readability)  || 5,
        efficiency:   Number(parsed.efficiency)   || 5,
        bestPractices: Number(parsed.bestPractices) || 5,
      },
    };
  } catch (e: any) {
    try {
      handleAiError(e, 'Evaluate');
    } catch (formattedError: any) {
      return { error: formattedError.message };
    }
  }
}

// ── AI Compiler Doctor (Heal) ────────────────────────────────────────────────
export type HealOutput = {
  explanation:   string;
  line:          number;
  correctedCode: string;
};

const HealOutputSchema = z.object({
  explanation: z.string().describe('Clear 1-2 sentence explanation of the error and how to fix it'),
  line: z.number().describe('1-indexed line number in the source code where the error occurred, or 0 if general'),
  correctedCode: z.string().describe('The complete corrected source code. Do not truncate it.'),
});

export async function healCodeWithError(
  code: string,
  error: string,
  language: string,
): Promise<{ data?: HealOutput; error?: string }> {
  try {
    const response = await generateWithRetryAndFallback({
      task: 'coding',
      config: { maxOutputTokens: 1000 },
      prompt: `You are an expert compiler debugger. Diagnose this ${language} compiler error and provide the corrected code.

Source Code:
\`\`\`
${trimCode(code)}
\`\`\`

Compiler Output (Stderr / Error Trace):
\`\`\`
${error.slice(0, 1500)}
\`\`\``,
      output: {
        schema: HealOutputSchema,
      },
    });

    if (!response.output) {
      throw new Error('AI returned invalid JSON structure.');
    }

    const parsed = response.output;
    return {
      data: {
        explanation:   parsed.explanation   || 'General syntax or compile error.',
        line:          Number(parsed.line)  || 0,
        correctedCode: parsed.correctedCode || code,
      },
    };
  } catch (e: any) {
    try {
      handleAiError(e, 'Heal');
    } catch (formattedError: any) {
      return { error: formattedError.message };
    }
  }
}

// ── Inline AI Autocomplete ───────────────────────────────────────────────────
export type SuggestionOutput = {
  suggestion: string;
};

const SuggestionOutputSchema = z.object({
  suggestion: z.string().describe('The code suggestion to insert at the cursor position. Write only the code that completes the current line or block. No markdown, no surrounding comments unless requested.'),
});

export async function getInlineSuggestion(
  codeBefore: string,
  codeAfter: string,
  language: string,
): Promise<{ data?: SuggestionOutput; error?: string }> {
  try {
    const response = await generateWithRetryAndFallback({
      task: 'general',
      config: { maxOutputTokens: 120, temperature: 0.1 },
      prompt: `You are a professional software engineer inline AI autocomplete provider (ghost text).
Provide the next code completion suggestions for this code snippet.
Language: ${language}

Code before cursor:
"""
${codeBefore}
"""

Code after cursor:
"""
${codeAfter}
"""

Your task is to generate ONLY the code that should be immediately inserted at the cursor position. 
Do NOT repeat any code that is already in "Code before cursor" or "Code after cursor".
Do NOT write markdown code blocks, explanations, or comments unless they are part of the suggestions.
Write ONLY the suggestion itself. Keep it short (usually 1-3 lines max).`,
      output: {
        schema: SuggestionOutputSchema,
      },
    });

    if (!response.output) {
      throw new Error('AI returned invalid JSON structure.');
    }

    return { data: response.output };
  } catch (e: any) {
    try {
      handleAiError(e, 'Autocomplete');
    } catch (formattedError: any) {
      return { error: formattedError.message };
    }
  }
}

// ── Daily AI Algorithm Arena ────────────────────────────────────────────────
export type DailyPuzzleTestCase = {
  input: string;
  expectedOutput: string;
};

export type DailyPuzzleOutput = {
  title: string;
  description: string;
  template: string;
  testCases: DailyPuzzleTestCase[];
};

const DailyPuzzleOutputSchema = z.object({
  title: z.string().describe('Title of the coding challenge'),
  description: z.string().describe('Detailed markdown description including input/output format, constraints, and examples'),
  template: z.string().describe('Initial code including a function stub for the user to edit, and a driver at the bottom to read stdin and print stdout. Do not include markdown formatting like ``` in the template string.'),
  testCases: z.array(
    z.object({
      input: z.string().describe('The standard input (stdin) string for this test case'),
      expectedOutput: z.string().describe('The expected standard output (stdout) string for this test case (whitespace trimmed)'),
    })
  ).min(5).max(5).describe('Exactly 5 test cases'),
});

export async function generateDailyPuzzle(
  language: string,
): Promise<{ data?: DailyPuzzleOutput; error?: string }> {
  try {
    const response = await generateWithRetryAndFallback({
      task: 'coding',
      config: { maxOutputTokens: 1500, temperature: 0.2 },
      prompt: `You are an elite competitive programming platform problem writer.
Generate a fresh daily programming challenge for the language: ${language}.

The challenge should be of Easy-Medium difficulty, suitable for typical software engineers.
Make sure the template code includes:
1. A clear function stub for the user to implement (e.g. solve, twoSum, findShortestPath).
2. A driver program at the bottom (clearly marked with a comment "// DO NOT MODIFY BELOW THIS LINE") that:
   - Reads input from standard input (stdin)
   - Parses the input
   - Calls the user's function/method
   - Prints the result to standard output (stdout).
Ensure the template compiles and runs cleanly in ${language}.

Provide exactly 5 distinct test cases in the testCases array.
The expectedOutput should match the output printed by the driver program when given the corresponding input.`,
      output: {
        schema: DailyPuzzleOutputSchema,
      },
    });

    if (!response.output) {
      throw new Error('AI returned invalid JSON structure.');
    }

    return { data: response.output };
  } catch (e: any) {
    try {
      handleAiError(e, 'DailyPuzzle');
    } catch (formattedError: any) {
      return { error: formattedError.message };
    }
  }
}

