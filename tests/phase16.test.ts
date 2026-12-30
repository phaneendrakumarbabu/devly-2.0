import test from 'node:test';
import assert from 'node:assert/strict';
import {context,restore,storageId,emptyMemory} from '../src/lib/tutor-memory';
import {infer,routeOrder} from '../src/ai/helpers/inference';
import {teach,lessonContext} from '../src/lib/server/tutor';

test('local and cloud stay within provider boundaries, auto can recover',async()=>{
  assert.deepEqual(routeOrder('local',true),['ollama']);
  assert.deepEqual(routeOrder('cloud',false),['gemini']);
  const calls:string[]=[];
  const answer=await infer({prompt:'debug',task:'coding'},'auto',async provider=>{
    calls.push(provider);
    if(provider==='gemini')throw Error();
    return {text:'hint'};
  });
  assert.deepEqual(calls,['gemini','ollama']);
  assert.equal(answer.fallback,true);
  await assert.rejects(infer({prompt:'private'},'local',async p=>{calls.push(p);throw Error();}));
  assert.equal(calls.join(','),'gemini,ollama,ollama');
});
test('browser memory is scoped, validated and bounded for follow-ups',()=>{
  assert.notEqual(storageId(),storageId('guest'));
  assert.notEqual(storageId('a'),storageId('b'));
  assert.equal(restore('{'),null);
  const memory={goal:'loops',review:['Lists'],turns:Array.from({length:12},(_,i)=>({
    question:String(i),answer:'a'.repeat(1000),elapsed:30,provider:'local',sources:[],
  }))};
  assert.deepEqual(restore(JSON.stringify(memory)),memory);
  assert.deepEqual(context(memory).history.map(t=>t.question),['9','10','11']);
  assert.equal(context(memory).history[0].answer.length,500);
  memory.turns.push(memory.turns[0]);
  assert.equal(restore(JSON.stringify(memory)),null);
});
test('follow-ups carry context and retrieval while concurrent learners stay separate',async()=>{
  const input={question:'Why?',...context(emptyMemory()),goal:'trace loops',history:[{question:'Explain range()',answer:'Try 1,2,3'}]};
  assert.ok(lessonContext('Why?',input.history[0].question).length);
  let count=0;
  const mock:typeof infer=async (options,mode)=>{
    assert.equal(mode,'local');
    const prompt=JSON.parse(options.prompt);
    assert.deepEqual(prompt.history,input.history);
    assert.equal(prompt.goal,input.goal);
    assert.ok(prompt.notes.length);
    return {text:String(++count),provider:'test',fallback:false};
  };
  const results=await Promise.all(['a','b','c','d','a'].map(async id=>(await teach(id,input,mock)).json()));
  assert.equal(count,4);
  assert.equal(new Set(results.map(r=>r.answer)).size,4);
  assert.deepEqual(results[0],results[4]);
  assert.equal((await teach('a',{...input,question:' '},mock)).status,400);
  assert.equal((await teach('a',input,async()=>{throw Error('private');})).status,503);
});