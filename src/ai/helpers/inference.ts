import type { ZodTypeAny } from 'zod';
import {zodToJsonSchema} from 'zod-to-json-schema';
import {Pool,Busy} from '../../lib/server/mentor-pool';
import {recordRequestStats} from '../diagnostics/health';
import {isRetryableError} from '../retry/retry';
import {getFallbackModel, VERIFIED_FALLBACK_MODELS} from '../fallback/model-fallback';
import {readAdminSettingsSync} from '../../lib/server/admin-config';

export type Mode='local'|'auto'|'cloud';
export type Provider='ollama'|'gemini';
export type Task='general'|'coding'|'tutor'|'interview';
export type Options={
  prompt:string; system?:string; model?:string; task?:Task;
  config?:{maxOutputTokens?:number;temperature?:number};
  output?:{schema:ZodTypeAny};
};
export type Answer={text:string;output?:unknown;provider:string;fallback:boolean};
const shared=globalThis as typeof globalThis & {devlyLimits?:Record<Provider,Pool<unknown>>};
const limits=shared.devlyLimits??= {ollama:new Pool<unknown>(1,8,45000),gemini:new Pool<unknown>(3,8,12000)};
export function scheduled<T>(provider:Provider,run:()=>Promise<T>){
  return limits[provider].run(run) as Promise<T>;
}
export function defaultMode():Mode{
  const mode=process.env.DEVLY_AI_MODE;
  return mode==='auto'||mode==='cloud'?mode:'local';
}
export function routeOrder(mode:Mode,heavy:boolean):Provider[]{
  if(mode==='local')return ['ollama'];
  if(mode==='cloud')return ['gemini'];
  return heavy?['gemini','ollama']:['ollama','gemini'];
}
export function modelFor(task:Task){
  const preferred=readAdminSettingsSync().preferredOllamaModel;
  if(preferred)return preferred;
  return task==='coding'?process.env.DEVLY_OLLAMA_MODEL||'qwen2.5-coder:7b':
    process.env.DEVLY_OLLAMA_FAST_MODEL||'llama3.2:latest';
}
async function invoke(provider:Provider,o:Options,model:string){
  const schema=o.output?.schema;
  if(provider==='gemini'){
    const {ai}=await import('../genkit');
    const {prompt,system,config,output}=o;
    const r=await ai.generate({prompt,system,config,output,model,abortSignal:AbortSignal.timeout(30000)});
    return schema?{output:schema.parse(r.output),text:''}:{text:r.text};
  }
  if(!/^[a-z0-9_.:-]+$/i.test(model)||/cloud/i.test(model))throw Error('Invalid local model');
  const format=schema?zodToJsonSchema(schema,{$refStrategy:'none',target:'openApi3'}):undefined;
  const size=o.prompt.length+(o.system?.length??0);
  if(size>18000)throw Error('Input exceeds local context budget');
  const res=await fetch('http://127.0.0.1:11434/api/chat',{
    method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',redirect:'error',
    signal:AbortSignal.timeout(120000),
    body:JSON.stringify({model,format,stream:false,keep_alive:'15m',
      options:{temperature:o.config?.temperature??0.2,num_ctx:size>4800 || (o.config?.maxOutputTokens??0)>1600?8192:4096,
        num_predict:Math.min(3500,o.config?.maxOutputTokens??1200)},
      messages:[{role:'system',content:(o.system??'You are a helpful programming teacher.')+(schema?' Return only JSON matching the requested schema.':'')},
        {role:'user',content:o.prompt}]}),
  });
  if(!res.ok)throw Error('Local model unavailable');
  const data=await res.json();
  const text=data.message?.content;
  if(data.done_reason==='length'||typeof text!=='string'||!text.trim())throw Error('Incomplete local response');
  return schema?{output:schema.parse(JSON.parse(text)),text}:{text};
}
export async function infer(o:Options,mode:Mode=defaultMode(),generate:typeof invoke=invoke,localModel?:string):Promise<Answer>{
  const start=Date.now();
  const order=routeOrder(mode,o.task==='coding'||o.prompt.length>4200);
  let last:unknown;
  let attempts=0;
  for(const provider of order){
    let model=provider==='ollama'?(localModel??modelFor(o.task??'general')):o.model??VERIFIED_FALLBACK_MODELS[0];
    for(let i=0;i<2;i++){
      try{
        const result=await scheduled(provider,()=>generate(provider,o,model));
        if(!o.output&&!result.text?.trim())throw Error('Empty answer');
        recordRequestStats(model,Date.now()-start,attempts,attempts>0,false,null,o.task??'general');
        return {...result,provider:model,fallback:attempts>0};
      }catch(error){
        last=error;attempts++;
        const next=provider==='gemini'&&i===0&&mode==='cloud'&&isRetryableError(error)?getFallbackModel(model):null;
        if(!next)break;
        model=next;
      }
    }
  }
  recordRequestStats(order.join('/'),Date.now()-start,attempts-1,attempts>1,false,new Error(last instanceof Busy?'Queue full':'AI unavailable'),o.task??'general');
  throw last instanceof Busy?last:new Error('AI provider unavailable. Try a shorter request or check the configured model.');
}
