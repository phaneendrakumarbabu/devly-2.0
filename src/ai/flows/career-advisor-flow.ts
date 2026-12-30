// Internal AI flow — called from actions.ts

import { generateWithRetryAndFallback } from '../helpers/generateWithRetryAndFallback';
import { careerPaths } from '@/lib/career-paths';
import { z } from 'zod';
import { handleAiError } from '../error-handler';

export type CareerAdvisorInput = {
  interests:     string[];
  currentSkills: string;
  learningStyle: string;
};
export type CareerAdvisorOutput = {
  recommendedPathSlug: string;
  justification:       string;
  skillAnalysis: {
    possessed: string[];
    missing:   string[];
  };
};

const allPathSlugs = careerPaths.map(p => p.slug);
const allPathSkills = [...new Set(careerPaths.flatMap(p => p.skills))];

const CareerAdvisorOutputSchema = z.object({
  recommendedPathSlug: z.string().describe('The best matching career path slug selected from the provided available slugs list'),
  justification: z.string().describe('A short encouraging sentence explaining why this path is recommended'),
  skillAnalysis: z.object({
    possessed: z.array(z.string()).describe('Array of skills the user already possesses that are relevant, mapped to the available skills list if applicable'),
    missing: z.array(z.string()).describe('Array of skills the user is missing and needs to learn for this career path, mapped to the available skills list if applicable'),
  }),
});

export async function careerAdvisor(input: CareerAdvisorInput): Promise<CareerAdvisorOutput> {
  try {
    const response = await generateWithRetryAndFallback({
      config: { maxOutputTokens: 900, temperature: 0.2 },
      prompt: `You are a tech career advisor. Match the student to the BEST fitting career path.
User interests: ${JSON.stringify(input.interests)}
Current skills: "${input.currentSkills}"
Learning style: "${input.learningStyle}"

Available career path slugs (you MUST pick one of these exactly): ${JSON.stringify(allPathSlugs)}
Available skills to reference: ${JSON.stringify(allPathSkills)}

Return a JSON object with:
- recommendedPathSlug: one slug from the available list above (exact match)
- justification: one encouraging sentence explaining the recommendation
- skillAnalysis: object with possessed (array of skills the user has) and missing (array they need to learn)
Do NOT include any text outside the JSON object.`,
      output: {
        schema: CareerAdvisorOutputSchema,
      },
    });

    if (!response.output) {
      throw new Error('AI returned invalid JSON structure.');
    }

    const output = response.output;
    return {
      recommendedPathSlug: allPathSlugs.includes(output.recommendedPathSlug)
        ? output.recommendedPathSlug
        : allPathSlugs[0],
      justification: output.justification || '',
      skillAnalysis: {
        possessed: Array.isArray(output.skillAnalysis?.possessed) ? output.skillAnalysis.possessed : [],
        missing:   Array.isArray(output.skillAnalysis?.missing)   ? output.skillAnalysis.missing   : [],
      },
    };
  } catch (err: any) {
    handleAiError(err, 'Career Advisor');
  }
}
