// Internal AI flow — called from actions.ts

import { generateWithRetryAndFallback } from '../helpers/generateWithRetryAndFallback';
import { z } from 'zod';
import { handleAiError } from '../error-handler';
 
const TechNewsBotInputSchema = z.object({ query: z.string() });
export type TechNewsBotInput  = z.infer<typeof TechNewsBotInputSchema>;
export type TechNewsBotOutput = { intro: string; news: { title: string; summary: string; source?: string }[] };
 
const TechNewsItemSchema = z.object({
  title: z.string().describe('Catchy headline of the news article'),
  summary: z.string().describe('A 1-2 sentence concise summary of the news development'),
  source: z.string().optional().describe('Optional source outlet or company name (e.g. Google, OpenAI, TechCrunch)'),
});
 
const TechNewsBotOutputSchema = z.object({
  intro: z.string().describe('A friendly, conversational 1-sentence introduction to the news'),
  news: z.array(TechNewsItemSchema).describe('Array of up to 5 tech news items matching the query or general tech news'),
});
 
export async function techNewsBot(input: TechNewsBotInput): Promise<TechNewsBotOutput> {
  try {
    const response = await generateWithRetryAndFallback({
      config: { maxOutputTokens: 1000, temperature: 0.3 },
      prompt: `You are "Techie", a friendly tech news AI. Generate or discuss recent tech news matching the user's request.
User query: ${input.query}
 
Return a JSON object with:
- intro: a friendly 1-sentence introduction
- news: array of up to 5 items, each with title (catchy headline), summary (1-2 sentences), source (optional outlet name)
Do NOT include any text outside the JSON object.`,
      output: {
        schema: TechNewsBotOutputSchema,
      },
    });

    if (!response.output) {
      throw new Error('AI returned invalid JSON structure.');
    }

    const output = response.output;
    return {
      intro: output.intro || 'Here are the latest tech updates:',
      news:  Array.isArray(output.news) ? output.news.slice(0, 5) : [],
    };
  } catch (err: any) {
    handleAiError(err, 'Tech News Bot');
  }
}
