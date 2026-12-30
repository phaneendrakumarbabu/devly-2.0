// Central AI error handler to catch and translate Gemini/Genkit errors
// into user-friendly error messages (e.g. 503 service unavailable, 429 rate limit)

export function handleAiError(error: any, contextMsg: string): never {
  // Print complete original error in the server logs (Step 10)
  console.error(`[AI Error Diagnostics - ${contextMsg}]:`, error);
  if (error && typeof error === 'object') {
    console.error(`Error details: ${JSON.stringify(error)}`);
  }
  
  const errMsg = String(error?.message || error || '').toUpperCase();

  // 503 / service unavailable / overloaded / timeout
  if (
    errMsg.includes('503') ||
    errMsg.includes('SERVICE UNAVAILABLE') ||
    errMsg.includes('OVERLOADED') ||
    errMsg.includes('UNAVAILABLE') ||
    errMsg.includes('TIMEOUT')
  ) {
    throw new Error('AI is temporarily busy. Please wait a few seconds.');
  }

  // 429 / rate limit
  if (
    errMsg.includes('429') ||
    errMsg.includes('QUOTA EXCEEDED') ||
    errMsg.includes('RATE LIMIT') ||
    errMsg.includes('RESOURCE_EXHAUSTED')
  ) {
    throw new Error('Rate limit reached. Please try again in a minute.');
  }

  // Auth / key errors
  if (
    errMsg.includes('401') ||
    errMsg.includes('403') ||
    errMsg.includes('API KEY') ||
    errMsg.includes('API_KEY') ||
    errMsg.includes('API KEY NOT VALID')
  ) {
    throw new Error('AI authentication failed. Please check system configurations.');
  }

  // Schema / parse / validation failures
  if (
    error instanceof SyntaxError ||
    errMsg.includes('PARSE') ||
    errMsg.includes('SCHEMA') ||
    errMsg.includes('VALIDATION') ||
    errMsg.includes('INVALID JSON') ||
    errMsg.includes('INVALID_ARGUMENT') ||
    errMsg.includes('OUTPUT FORMAT') ||
    errMsg.includes('FAILED TO PARSE')
  ) {
    throw new Error('The AI returned an unexpected response structure. Please try again.');
  }

  // Fallback
  throw new Error('Unable to generate content right now. Please try again.');
}
