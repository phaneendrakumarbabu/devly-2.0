// Internal AI flow — called from actions.ts

import { generateWithRetryAndFallback } from '../helpers/generateWithRetryAndFallback';
import { z } from 'zod';
import { handleAiError } from '../error-handler';

const InputSchema = z.object({
  domain:          z.string(),
  interests:       z.string(),
  experienceLevel: z.enum(['beginner', 'intermediate', 'advanced']),
});
export type PersonalizedRoadmapInput = z.infer<typeof InputSchema>;

export type RoadmapStep = { title: string; description: string; subPoints: string[] };
export type PersonalizedRoadmapOutput = {
  introduction: string;
  steps: RoadmapStep[];
  conclusion: string;
};

const RoadmapStepSchema = z.object({
  title: z.string().describe('Short title of the step'),
  description: z.string().describe('Clear description of what to learn in this step'),
  subPoints: z.array(z.string()).describe('3-5 subpoints/topics/resources for this step'),
});

const PersonalizedRoadmapOutputSchema = z.object({
  introduction: z.string().describe('1-sentence introduction to the roadmap based on the user level and interests'),
  steps: z.array(RoadmapStepSchema).describe('3-5 progressive steps to master the domain'),
  conclusion: z.string().describe('1-sentence encouraging wrap-up'),
});

export async function personalizedRoadmap(input: PersonalizedRoadmapInput): Promise<PersonalizedRoadmapOutput> {
  try {
    const response = await generateWithRetryAndFallback({
      config: { maxOutputTokens: 1500, temperature: 0.3 },
      prompt: `Create a personalized tech learning roadmap.
Domain: ${input.domain}
Interests: ${input.interests}
Level: ${input.experienceLevel}

Return a JSON object with:
- introduction: 1 sentence introducing the roadmap
- steps: array of 4 progressive steps, each with title (short name), description (what to learn), subPoints (array of 3-4 specific topics/tools)
- conclusion: 1 encouraging sentence to wrap up
Do NOT include any text outside the JSON object.`,
      output: {
        schema: PersonalizedRoadmapOutputSchema,
      },
    });

    if (!response.output) {
      throw new Error('AI returned invalid JSON structure.');
    }

    return response.output;
  } catch (err: any) {
    handleAiError(err, 'Personalized Roadmap');
  }
}
