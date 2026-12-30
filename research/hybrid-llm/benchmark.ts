import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { hybridReply } from '../../src/lib/server/hybrid-mentor';
import { examples, adviceSchema } from '../../src/lib/mentor';

async function run(){
  // Fixed inputs only. Never call the cloud or save answers.
  const input={...examples[0],route:'local',repeats:0};
  const start=Date.now();
  const ask=async()=>{
    const response=await hybridReply('benchmark',input);
    assert.equal(response.status,200);
    const body=await response.json();
    adviceSchema.parse(body);
    assert.ok(body.hints[1].includes('0, 1 and 2') && body.test.includes('24'));
    return {provider:body.provider, via:body.via, elapsed:body.elapsed, sources:body.sources.map((s:{id:string})=>s.id)};
  };
  const concurrent=await Promise.all(Array.from({length:4},ask));
  assert.deepEqual(concurrent.map(x=>x.via),['generated','shared','shared','shared']);
  const repeat=await ask();
  assert.equal(repeat.via,'cache');
  const summary={scenario:'One fixed example, same learner, four identical concurrent requests then one repeat',totalMs:Date.now()-start,concurrent,repeat};
  writeFileSync('research/hybrid-llm/local-run.json',JSON.stringify(summary,null,2)+'\n');
  console.log(summary);
}
run().catch(error=>{console.error(error);process.exitCode=1;});