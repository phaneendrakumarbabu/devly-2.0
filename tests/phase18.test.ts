import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveMath} from '../src/lib/server/expression-check';
import {prompts} from '../research/phase18/prompts';
import {forecast} from '../src/lib/forecast';
import {supportCheck,followsPath} from '../src/lib/support-check';
import {nextItemFair,type Attempt} from '../src/lib/learning';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('last assignment wins and inline expressions take precedence over stale history',()=>{
 for(const [question,key,prior] of prompts){
  const r=resolveMath(question,prior?[{question:prior}]:[]);
  assert.ok(r && !r.missing,question);
  assert.equal(r.result,key,question);
 }
 assert.equal(resolveMath('For x = 4, what is x * 2? Now change x to 3.5',[]),undefined);
});
test('seed zero and nonzero drive scheduling, forecasting and replay together',()=>{
 for(let seed=0;seed<40;seed++){
  const h:Attempt[]=[];
  for(let i=0;i<=14;i++){
   const step=nextItemFair(h,seed)!;
   if(i>=8){
    assert.ok(followsPath(h,seed));
    const p=forecast(h,undefined,seed).upcoming!;
    assert.equal(step.topic,p.topic);
    assert.equal(step.item,p.item);
    assert.equal(supportCheck(h,undefined,seed)?.probability,p.probability);
   }
   h.push({...step,correct:true,at:i});
  }
 }
});
test('admin model selection isolates cached and in-flight requests',async()=>{
 const cwd=process.cwd(),dir=mkdtempSync(join(tmpdir(),'devly-cache-'));
 const original=global.fetch, saved=process.env.DEVLY_AI_MODE;
 try{
  process.chdir(dir);mkdirSync('db');process.env.DEVLY_AI_MODE='local';
  const {generateWithRetryAndFallback:ask}=await import('../src/ai/helpers/generateWithRetryAndFallback');
  const calls:string[]=[];
  global.fetch=async(_,init)=>{
   const model=JSON.parse(String(init?.body)).model;calls.push(model);
   return Response.json({message:{content:model}});
  };
  function select(preferredOllamaModel:string){
   writeFileSync('db/admin-settings.json',JSON.stringify({preferredOllamaModel}));
   return ask({prompt:'same test question'});
  }
  const a=select('small'),b=select('other');
  assert.equal((await a).text,'small');assert.equal((await b).text,'other');
  assert.equal((await select('small')).text,'small');
  assert.deepEqual(calls,['small','other']);
 }finally{
  process.chdir(cwd);global.fetch=original;
  if(saved===undefined)delete process.env.DEVLY_AI_MODE;else process.env.DEVLY_AI_MODE=saved;
  rmSync(dir,{recursive:true,force:true});
 }
});