// Internal AI flow — called from actions.ts

import { generateWithRetryAndFallback } from '../helpers/generateWithRetryAndFallback';
import { z } from 'zod';
import { handleAiError } from '../error-handler';

const CodeAnalysisInputSchema = z.object({
  code:     z.string(),
  language: z.string(),
});
export type CodeAnalysisInput = z.infer<typeof CodeAnalysisInputSchema>;

export type Finding = {
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  title: string;
  description: string;
  line?: string;
  suggestion: string;
};
export type CodeAnalysisOutput = {
  overallScore:      number;
  summary:           string;
  bugs:              Finding[];
  performance:       Finding[];
  security:          Finding[];
  bestPractices:     Finding[];
  refactoredSnippet?: string;
};

const MAX_CHARS = 3000;

const FindingSchema = z.object({
  severity: z.enum(['critical', 'high', 'medium', 'low', 'info']).describe('The severity of the issue'),
  title: z.string().describe('Short title of the finding'),
  description: z.string().describe('Clear description of the issue (under 20 words)'),
  line: z.string().optional().describe('Optional line number or range where the issue occurs'),
  suggestion: z.string().describe('Actionable suggestion on how to fix it'),
});

const CodeAnalysisOutputSchema = z.object({
  overallScore: z.number().min(0).max(100).describe('Overall code quality score from 0 to 100'),
  summary: z.string().describe('A 2-sentence max summary review of the code'),
  bugs: z.array(FindingSchema).max(3).describe('Up to 3 bug or logic issues found'),
  performance: z.array(FindingSchema).max(3).describe('Up to 3 performance bottleneck issues found'),
  security: z.array(FindingSchema).max(3).describe('Up to 3 security vulnerability issues found'),
  bestPractices: z.array(FindingSchema).max(3).describe('Up to 3 best practices or style issues found'),
  refactoredSnippet: z.string().optional().describe('An optional complete refactored snippet demonstrating improvements'),
});

export async function codeAnalysis(input: CodeAnalysisInput): Promise<CodeAnalysisOutput> {
  const code = input.code.length > MAX_CHARS
    ? input.code.slice(0, MAX_CHARS) + '\n// ...(truncated)'
    : input.code;

  try {
    const response = await generateWithRetryAndFallback({
      task: 'coding',
      config: { maxOutputTokens: 2000, temperature: 0.2 },
      prompt: `You are a senior ${input.language} engineer performing a code review.
Analyse this ${input.language} code and return a JSON object:
\`\`\`
${code}
\`\`\`

Return a JSON object with:
- overallScore: number 0-100
- summary: 2 sentences max describing overall quality
- bugs: array of up to 2 issues (each: severity, title, description, suggestion)
- performance: array of up to 2 issues
- security: array of up to 2 issues  
- bestPractices: array of up to 2 issues
- refactoredSnippet: optional improved code snippet (omit if no major changes needed)
Do NOT include any text outside the JSON object.`,
      output: {
        schema: CodeAnalysisOutputSchema,
      },
    });

    if (!response.output) {
      throw new Error('AI returned invalid JSON structure.');
    }

    const parsed = response.output;
    return {
      overallScore:      Number(parsed.overallScore) || 50,
      summary:           parsed.summary           || '',
      bugs:              parsed.bugs              || [],
      performance:       parsed.performance       || [],
      security:          parsed.security          || [],
      bestPractices:     parsed.bestPractices     || [],
      refactoredSnippet: parsed.refactoredSnippet || undefined,
    };
  } catch (err: any) {
    handleAiError(err, 'Code Analysis');
  }
}
