import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

function getApiKey() {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GENAI_API_KEY;
}

type GenkitInstance = ReturnType<typeof genkit>;
let cachedAi: GenkitInstance | null = null;

function getAi(): GenkitInstance {
  if (cachedAi) return cachedAi;
  const apiKey = getApiKey();
  if (!apiKey) {
    console.error('ERROR: Google AI API key is required. Please set GEMINI_API_KEY, GOOGLE_API_KEY, or GOOGLE_GENAI_API_KEY in your .env.local file');
    throw new Error('Google AI API key is required. Please set GEMINI_API_KEY, GOOGLE_API_KEY, or GOOGLE_GENAI_API_KEY in your .env.local file');
  }
  cachedAi = genkit({
    plugins: [
      googleAI({
        apiVersion: 'v1' as const,
        apiKey,
      }),
    ],
    model: 'googleai/gemini-2.5-flash',
  });
  return cachedAi;
}

// Lazily initialized so non-AI routes (Firebase Auth, Firestore) boot even before a Gemini key is configured.
export const ai = new Proxy({} as GenkitInstance, {
  get(_target, prop, receiver) {
    const instance = getAi();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

