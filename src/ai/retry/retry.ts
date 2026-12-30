/**
 * Checks if the given AI error is transient and should be retried.
 * Retryable errors: RESOURCE_EXHAUSTED, 429, UNAVAILABLE, 503.
 * Non-retryable errors: 400, 401, 403, 404, invalid prompt/key, etc.
 */
export function isRetryableError(error: any): boolean {
  const errMsg = String(error?.message || error || '').toUpperCase();
  const status = Number(error?.status || error?.statusCode || 0);

  // 1. Check non-retryable conditions first (Step 3 & 4)
  if (
    errMsg.includes('API KEY NOT VALID') ||
    errMsg.includes('API_KEY_INVALID') ||
    errMsg.includes('INVALID_ARGUMENT') ||
    errMsg.includes('400') ||
    errMsg.includes('401') ||
    errMsg.includes('403') ||
    errMsg.includes('404') ||
    errMsg.includes('PERMISSION_DENIED') ||
    errMsg.includes('LIMIT: 0') ||
    errMsg.includes('LIMIT:0')
  ) {
    return false;
  }

  // 2. Explicit HTTP retryable status codes
  if (status === 429 || status === 503) {
    return true;
  }

  // 3. Transient error message checks
  if (
    errMsg.includes('RESOURCE_EXHAUSTED') ||
    errMsg.includes('429') ||
    errMsg.includes('503') ||
    errMsg.includes('UNAVAILABLE') ||
    errMsg.includes('OVERLOADED') ||
    errMsg.includes('QUOTA') ||
    errMsg.includes('RATE LIMIT')
  ) {
    return true;
  }

  return false;
}

export async function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
