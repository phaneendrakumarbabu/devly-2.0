import crypto from 'crypto';

export function getRequestFingerprint(options: {prompt:string;model?:string;config?:unknown;output?:unknown}): string {
  const prompt = options.prompt || '';
  const model = options.model || '';
  const config = JSON.stringify(options.config || {});
  const output = JSON.stringify(options.output || {});
  
  return crypto
    .createHash('sha256')
    .update(JSON.stringify([prompt,model,config,output]))
    .digest('hex');
}

// Global store for in-flight requests (promise coalescing)
const inflightRequests = new Map<string, Promise<unknown>>();

export async function deduplicateRequest<T>(
  fingerprint: string,
  executeFn: () => Promise<T>
): Promise<T> {
  const existingPromise = inflightRequests.get(fingerprint);
  if (existingPromise) {
    return existingPromise as Promise<T>;
  }

  const promise = executeFn().finally(() => {
    inflightRequests.delete(fingerprint);
  });

  inflightRequests.set(fingerprint, promise);
  return promise;
}
