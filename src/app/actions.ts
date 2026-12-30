'use server';

import { aiResourceSummarizer, AiResourceSummarizerInput } from '@/ai/flows/ai-resource-summarizer';
import { personalizedRoadmap, PersonalizedRoadmapInput, PersonalizedRoadmapOutput } from '@/ai/flows/personalized-roadmap';
import { projectIdeaGenerator, ProjectIdeaGeneratorInput } from '@/ai/flows/project-idea-generator';
import { careerAdvisor } from '@/ai/flows/career-advisor-flow';
import type { CareerAdvisorInput, CareerAdvisorOutput } from '@/ai/flows/career-advisor-flow';
import { codeAnalysis } from '@/ai/flows/code-analysis-flow';
import type { CodeAnalysisInput, CodeAnalysisOutput } from '@/ai/flows/code-analysis-flow';
import { techNewsBot } from '@/ai/flows/tech-news-bot-flow';
import type { TechNewsBotInput } from '@/ai/flows/tech-news-bot-flow';
import { conceptExplainer } from '@/ai/flows/concept-explainer';
import type { ConceptExplainerInput } from '@/ai/flows/concept-explainer';
import { generateWithRetryAndFallback } from '@/ai/helpers/generateWithRetryAndFallback';
import { z } from 'zod';
import { handleAiError } from '@/ai/error-handler';



// ── Resource Summarizer ───────────────────────────────────────────────────
export async function getResourceSummary(input: AiResourceSummarizerInput) {
  try {
    const data = await aiResourceSummarizer(input);
    return { data };
  } catch (e: any) {
    console.error(e);
    return { error: e.message || 'An unexpected error occurred.' };
  }
}

// ── Personalized Roadmap ──────────────────────────────────────────────────
export async function getPersonalizedRoadmap(
  input: PersonalizedRoadmapInput,
): Promise<{ data?: PersonalizedRoadmapOutput; error?: string }> {
  try {
    const data = await personalizedRoadmap(input);
    return { data };
  } catch (e: any) {
    console.error(e);
    return { error: e.message || 'An unexpected error occurred.' };
  }
}

// ── Project Idea Generator ────────────────────────────────────────────────
export async function getProjectIdea(input: ProjectIdeaGeneratorInput) {
  try {
    const data = await projectIdeaGenerator(input);
    return { data };
  } catch (e: any) {
    console.error(e);
    return { error: e.message || 'An unexpected error occurred.' };
  }
}

// ── Career Advisor ────────────────────────────────────────────────────────
export async function getCareerAdvice(
  input: CareerAdvisorInput,
): Promise<{ data?: CareerAdvisorOutput; error?: string }> {
  try {
    const data = await careerAdvisor(input);
    return { data };
  } catch (e: any) {
    console.error(e);
    return { error: e.message || 'An unexpected error occurred.' };
  }
}

// ── Code Analysis ─────────────────────────────────────────────────────────
export async function getCodeAnalysis(
  input: CodeAnalysisInput,
): Promise<{ data?: CodeAnalysisOutput; error?: string }> {
  try {
    const data = await codeAnalysis(input);
    return { data };
  } catch (e: any) {
    console.error(e);
    return { error: e.message || 'An unexpected error occurred.' };
  }
}

// ── Tech News Bot ─────────────────────────────────────────────────────────
export async function getTechNewsUpdate(input: TechNewsBotInput) {
  try {
    const data = await techNewsBot(input);
    return { data };
  } catch (e: any) {
    console.error(e);
    return { error: e.message || 'An unexpected error occurred.' };
  }
}

// ── Concept Explainer ─────────────────────────────────────────────────────
export async function getConceptExplanation(input: ConceptExplainerInput) {
  try {
    const data = await conceptExplainer(input);
    return { data };
  } catch (e: any) {
    console.error(e);
    return { error: e.message || 'An unexpected error occurred.' };
  }
}

// ── Constellation Quiz ──────────────────────────────────────────────────────
export type ConstellationQuizQuestion = {
  id: number;
  question: string;
  options: string[];
  correctAnswerIdx: number;
  explanation: string;
};

export type ConstellationQuizOutput = {
  questions: ConstellationQuizQuestion[];
};

const ConstellationQuizOutputSchema = z.object({
  questions: z.array(
    z.object({
      id: z.number().describe('Question ID (1, 2, 3)'),
      question: z.string().describe('The multiple choice question text'),
      options: z.array(z.string()).min(4).max(4).describe('Exactly 4 options'),
      correctAnswerIdx: z.number().min(0).max(3).describe('Index of the correct answer (0-3)'),
      explanation: z.string().describe('Short explanation of why the answer is correct under 15 words'),
    })
  ).min(3).max(3).describe('Exactly 3 questions'),
});

export async function generateConstellationQuiz(
  domain: string,
): Promise<{ data?: ConstellationQuizOutput; error?: string }> {
  try {
    const response = await generateWithRetryAndFallback({
      config: { maxOutputTokens: 1500, temperature: 0.3 },
      prompt: `Generate an interactive multiple-choice quiz for the technology domain: "${domain}".
Create exactly 3 challenging but fair questions.

Return a JSON object with:
- questions: array of exactly 3 items, each with:
  - id: number (1, 2, 3)
  - question: the question text
  - options: array of EXACTLY 4 answer choices (strings)
  - correctAnswerIdx: index 0-3 of the correct option
  - explanation: one sentence explaining why that answer is correct
Do NOT include any text outside the JSON object.`,
      output: {
        schema: ConstellationQuizOutputSchema,
      },
    });

    if (!response.output) {
      throw new Error('AI returned invalid JSON structure.');
    }

    return { data: response.output };
  } catch (e: any) {
    try {
      handleAiError(e, 'Quiz');
    } catch (formattedError: any) {
      return { error: formattedError.message };
    }
  }
}

// ── Project Starter ─────────────────────────────────────────────────────────
export type BoilerplateFile = {
  filename: string;
  content: string;
  explanation: string;
};

export type ProjectStarterOutput = {
  projectName: string;
  projectDescription: string;
  features: string[];
  boilerplateFiles: BoilerplateFile[];
};

const ProjectStarterOutputSchema = z.object({
  projectName: z.string().describe('Name of the SaaS project'),
  projectDescription: z.string().describe('2 sentence description of the project'),
  features: z.array(z.string()).max(3).describe('Up to 3 core features of the project'),
  boilerplateFiles: z.array(
    z.object({
      filename: z.string().describe('Relative path filename, e.g. "index.js" or "App.tsx"'),
      content: z.string().describe('Full source code placeholder/stub ready for the user to copy or solve'),
      explanation: z.string().describe('1 sentence explanation of what this file does'),
    })
  ).min(1).max(3).describe('Between 1 and 3 source code files'),
});

export async function generateProjectStarter(
  domain: string,
  experienceLevel: string,
): Promise<{ data?: ProjectStarterOutput; error?: string }> {
  try {
    const response = await generateWithRetryAndFallback({
      config: { maxOutputTokens: 1800, temperature: 0.3 },
      prompt: `Generate a premium SaaS project starter template.
Domain: ${domain}
Experience Level: ${experienceLevel}

Return a JSON object with:
- projectName: a catchy project name
- projectDescription: 2 sentences describing the project
- features: array of exactly 3 core features (strings)
- boilerplateFiles: array of 1-3 source code files, each with filename (e.g. "index.js"), content (stub/placeholder code), explanation (1 sentence)
Do NOT include any text outside the JSON object.`,
      output: {
        schema: ProjectStarterOutputSchema,
      },
    });

    if (!response.output) {
      throw new Error('AI returned invalid JSON structure.');
    }

    return { data: response.output };
  } catch (e: any) {
    try {
      handleAiError(e, 'ProjectStarter');
    } catch (formattedError: any) {
      return { error: formattedError.message };
    }
  }
}

