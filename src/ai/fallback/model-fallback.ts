// Verified fallback list of active models based on diagnostic tests
export const VERIFIED_FALLBACK_MODELS = [
  'googleai/gemini-2.5-flash',
  'googleai/gemini-3.5-flash',
  'googleai/gemini-2.5-flash-lite',
  'googleai/gemini-3.1-flash-lite',
];

/**
 * Resolves the next fallback model from the verified fallback list.
 * Returns null if all fallback options are exhausted.
 */
export function getFallbackModel(currentModel: string): string | null {
  const cleanModel = currentModel.replace('models/', '');
  const currentIndex = VERIFIED_FALLBACK_MODELS.indexOf(cleanModel);
  
  if (currentIndex === -1) {
    // If current model is not found in the verified fallback list, start from the first one
    return VERIFIED_FALLBACK_MODELS[0];
  }
  
  if (currentIndex + 1 < VERIFIED_FALLBACK_MODELS.length) {
    return VERIFIED_FALLBACK_MODELS[currentIndex + 1];
  }
  
  return null;
}
