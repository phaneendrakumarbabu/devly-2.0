// Internal AI flow — called from actions.ts

import { generateWithRetryAndFallback } from '../helpers/generateWithRetryAndFallback';
import { z } from 'zod';

const AiResourceSummarizerInputSchema = z.object({
  resourceContent: z.string(),
});
export type AiResourceSummarizerInput  = z.infer<typeof AiResourceSummarizerInputSchema>;
export type AiResourceSummarizerOutput = { summary: string };

export async function aiResourceSummarizer(
  input: AiResourceSummarizerInput,
): Promise<AiResourceSummarizerOutput> {
  const content = input.resourceContent.slice(0, 8000);
  const { text } = await generateWithRetryAndFallback({
    config: { maxOutputTokens: 600 },
    prompt: `Summarise this learning resource in 3-5 clear paragraphs covering key concepts and takeaways. Write in plain text — no JSON needed.\n\n${content}`,
  });
  return { summary: text ?? 'No summary generated.' };
}
