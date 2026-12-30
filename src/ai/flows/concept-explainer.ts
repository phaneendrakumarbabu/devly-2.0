// Internal AI flow — called from actions.ts

import { generateWithRetryAndFallback } from '../helpers/generateWithRetryAndFallback';
import { z } from 'zod';
import { handleAiError } from '../error-handler';

const ConceptExplainerInputSchema = z.object({ concept: z.string() });
export type ConceptExplainerInput  = z.infer<typeof ConceptExplainerInputSchema>;
export type ConceptExplainerOutput = {
  overview:   string;
  keyPoints:  { point: string; detail: string }[];
  analogy:    string;
};

const ConceptExplainerKeyPointSchema = z.object({
  point: z.string().describe('The name/aspect of the key point'),
  detail: z.string().describe('Brief details explaining the point (under 15 words)'),
});

const ConceptExplainerOutputSchema = z.object({
  overview: z.string().describe('A short, clear introductory explanation paragraph suitable for a beginner'),
  keyPoints: z.array(ConceptExplainerKeyPointSchema).describe('Up to 4 key concepts or components of the concept'),
  analogy: z.string().describe('A simple 1-sentence real-world analogy to help explain the concept'),
});

export async function conceptExplainer(input: ConceptExplainerInput): Promise<ConceptExplainerOutput> {
  try {
    const response = await generateWithRetryAndFallback({
      config: { maxOutputTokens: 1024, temperature: 0.2 },
      prompt: `You are a technical educator. Explain the concept "${input.concept}" for a beginner.
Return a JSON object with these EXACT fields:
- overview: 2-3 short sentences introducing the concept
- keyPoints: array of exactly 3 objects, each with "point" (name) and "detail" (under 10 words)
- analogy: one simple real-world analogy sentence
Do NOT include any text outside the JSON object.`,
      output: {
        schema: ConceptExplainerOutputSchema,
      },
    });

    if (!response.output) {
      throw new Error('AI returned invalid JSON structure.');
    }

    const output = response.output;
    return {
      overview:  output.overview  || '',
      keyPoints: Array.isArray(output.keyPoints) ? output.keyPoints.slice(0, 4) : [],
      analogy:   output.analogy   || '',
    };
  } catch (err: any) {
    handleAiError(err, 'Concept Explainer');
  }
}
