// Internal AI flow — called from actions.ts

import { generateWithRetryAndFallback } from '../helpers/generateWithRetryAndFallback';
import { z } from 'zod';
import { handleAiError } from '../error-handler';

const InputSchema = z.object({
  domain:          z.string(),
  technologies:    z.string(),
  experienceLevel: z.enum(['beginner', 'intermediate', 'advanced']),
});
export type ProjectIdeaGeneratorInput  = z.infer<typeof InputSchema>;
export type ProjectIdeaGeneratorOutput = { title: string; description: string; features: string[] };

const ProjectIdeaGeneratorOutputSchema = z.object({
  title: z.string().describe('A catchy, creative project title'),
  description: z.string().describe('A short paragraph describing the project idea, its target audience, and how it works'),
  features: z.array(z.string()).describe('3-5 key features/functional requirements for the project'),
});

export async function projectIdeaGenerator(input: ProjectIdeaGeneratorInput): Promise<ProjectIdeaGeneratorOutput> {
  try {
    const response = await generateWithRetryAndFallback({
      config: { maxOutputTokens: 800, temperature: 0.3 },
      prompt: `Generate a project idea in JSON format.
Domain: ${input.domain}
Technologies: ${input.technologies}
Level: ${input.experienceLevel}
Return a JSON object with: title (catchy project name), description (2-3 sentences about what it does), features (array of 3-5 key features as strings).
Do NOT include any text outside the JSON object.`,
      output: {
        schema: ProjectIdeaGeneratorOutputSchema,
      },
    });

    if (!response.output) {
      throw new Error('AI returned invalid JSON structure.');
    }

    return response.output;
  } catch (err: any) {
    handleAiError(err, 'Project Idea Generator');
  }
}
