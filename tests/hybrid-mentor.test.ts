import {test} from 'node:test';
import assert from 'node:assert/strict';
import {examples} from '../src/lib/mentor';
import {localModel,mentorInput,prepare,routeAdvice,hybridReply} from '../src/lib/server/hybrid-mentor';
import {Busy,Pool,RequestGate} from '../src/lib/server/mentor-pool';
import {POST} from '../src/app/api/mentor/route';

const input=mentorInput.parse({...examples[0],repeats:0});
const {message}=prepare(input);
const good={hints:['Locate','Trace','Repair'],alternative:'Loop',test:'Empty list'};
test('retrieval uses Devly excerpts, not answer keys or Python context for Java',()=>{
 const {sources}=prepare(input);
 assert.equal(sources[0].id,'mentor/bounds');
 assert.equal(sources[1].id,'python/3');
 assert.deepEqual(JSON.parse(message.prompt).lessons,sources);
 assert.ok(!message.prompt.includes('"answer":'));
 assert.ok(prepare({...input,...examples[3]}).sources.every(x=>!x.id.startsWith('python/')));
});
test('default is local and cannot spill to cloud on invalid replies',async()=>{
 let cloud=0;
 const providers={ollama:async()=>({}),gemini:async()=>{cloud++;return good;}};
 await assert.rejects(routeAdvice(input,message,providers));
 assert.equal(cloud,0);
 assert.equal((await routeAdvice({...input,route:'auto'},message,providers)).provider,'gemini');
 assert.equal(cloud,1);
 assert.equal((await hybridReply('test',{...input,route:'invalid'})).status,400);
});
test('auto routes by complexity, validates output and falls back both ways',async()=>{
 const providers={ollama:async()=>good,gemini:async()=>good};
 const d={...input,route:'auto' as const};
 assert.equal((await routeAdvice(d,message,providers)).provider,'ollama');
 assert.equal((await routeAdvice({...d,repeats:3},message,providers)).provider,'gemini');
 assert.equal((await routeAdvice({...d,repeats:3},message,{...providers,gemini:async()=>{throw Error();}})).provider,'ollama');
 await assert.rejects(routeAdvice({...d,route:'cloud'},message,{...providers,gemini:async()=>null}));
});
test('requests coalesce per learner, expire, isolate users and retry failures',async()=>{
 let runs=0;
 const gate=new RequestGate<number>(10,1000);
 const call=(id:string,now=0)=>gate.run(id,'key',async()=>++runs,now);
 const batch=await Promise.all([call('a'),call('a'),call('b')]);
 assert.deepEqual(batch.map(x=>x.via),['generated','shared','generated']);
 assert.equal((await call('a')).via,'cache');
 assert.equal((await call('a',1100)).via,'generated');
 assert.equal(runs,3);
 await assert.rejects(gate.run('err','key',async()=>{throw Error();}));
 assert.equal((await call('err')).via,'generated');
});
test('bounded queues reject overflow and expire waiting tasks',async()=>{
 const pool=new Pool<number>(1,1,20);
 let done!:(n:number)=>void;
 const first=pool.run(()=>new Promise(resolve=>{done=resolve;}));
 const waiting=pool.run(async()=>2);
 await assert.rejects(pool.run(async()=>3),Busy);
 await assert.rejects(waiting,Busy);
 done(1);assert.equal(await first,1);
 assert.equal(await pool.run(async()=>4),4);
 const gate=new RequestGate<number>(1);
 await gate.run('u','k',async()=>1);
 await assert.rejects(gate.run('u','k',async()=>2),Busy);
});
test('guest requests cannot supply custom code through the example route',async()=>{
 const reply=await POST(new Request('http://localhost/api/mentor?example=8',{method:'POST',body:'{}'}));
 assert.ok([401,403,503].includes(reply.status));
});

test('curated examples use verified traces only for exact matches',async()=>{
 const providers={ollama:async()=>good,gemini:async()=>good};
 const result=await routeAdvice(input,message,providers);
 assert.match(result.answer.test,/24/);
 const custom={...input,code:'print(other[100])'};
 const request=prepare(custom);
 assert.ok(!request.sources.some(s=>s.id.startsWith('example/')));
 assert.deepEqual((await routeAdvice(custom,request.message,providers)).answer,good);
 assert.equal(localModel(input),process.env.DEVLY_OLLAMA_FAST_MODEL||'llama3.2:latest');
 assert.equal(localModel({...input,repeats:3}),process.env.DEVLY_OLLAMA_MODEL||'qwen2.5-coder:7b');
});
