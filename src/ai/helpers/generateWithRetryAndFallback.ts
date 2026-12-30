import type {ZodTypeAny, infer as Output} from 'zod';
import {zodToJsonSchema} from 'zod-to-json-schema';
import {infer, modelFor, defaultMode, type Options, type Answer} from './inference';
import {aiCache} from '../cache/ai-cache';
import {getRequestFingerprint,deduplicateRequest} from '../utils/request-fingerprint';
import {recordRequestStats} from '../diagnostics/health';

export async function generateWithRetryAndFallback<S extends ZodTypeAny>(
  options: Omit<Options,"output"> & {output:{schema:S}}
): Promise<Omit<Answer,"output"> & {output:Output<S>}>;
export async function generateWithRetryAndFallback(options: Options): Promise<Answer>;
export async function generateWithRetryAndFallback(options: Options): Promise<Answer> {
  const mode=defaultMode();
  // Snapshot once so a concurrent settings change cannot relabel a queued answer.
  const selected=mode==='cloud'?undefined:modelFor(options.task??'general');
  const fingerprint=getRequestFingerprint({
    prompt:options.prompt,
    config:options.config,
    output:options.output && zodToJsonSchema(options.output.schema),
    model:JSON.stringify([mode,options.model,options.task,selected,options.system]),
  });
  const found=aiCache.get(fingerprint);
  if(found){
    recordRequestStats(found.provider,0,0,false,true,null);
    return found;
  }
  return deduplicateRequest(fingerprint,async()=>{
    const answer=await infer(options,mode,undefined,selected);
    aiCache.set(fingerprint,answer,120000);
    return answer;
  });
}