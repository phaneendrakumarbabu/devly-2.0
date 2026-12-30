import {writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {teach} from '../../src/lib/server/tutor';
import {context,emptyMemory,turn} from '../../src/lib/tutor-memory';
import {conceptExplainer} from '../../src/ai/flows/concept-explainer';
import {aiResourceSummarizer} from '../../src/ai/flows/ai-resource-summarizer';
const prompts=['Explain the remainder of 17 % 5.','How do I use range(1, 6, 2) in a loop?', 'How do I read the last element of a Python list?', 'When does an if condition use and?'];
async function run(){
  const start=performance.now();
  const rows=await Promise.all(prompts.map(async(question,i)=>{
    const t=performance.now();
    const response=await teach('synthetic-'+i,{...context(emptyMemory()),question,mode:'local'});
    const data=await response.json();
    const ok=turn.safeParse(data).success && data.question===question;
    return {case:i+1,status:response.status,ms:Math.round(performance.now()-t),ok,model:data.provider,notes:data.sources?.map((s:{name:string})=>s.name)};
  }));
  const latencies=rows.map(r=>r.ms).sort((a,b)=>a-b);
  const summary={workload:'Single burst, four synthetic identities, distinct local prompts, server function only',wallMs:Math.round(performance.now()-start),successful:rows.filter(r=>r.ok).length,medianMs:(latencies[1]+latencies[2])/2,maxMs:latencies[3],rows};
  console.log(summary);
  writeFileSync('research/phase18/burst.json',JSON.stringify(summary,null,2)+'\n');
  if(summary.successful!==4)process.exitCode=1;
  process.env.DEVLY_AI_MODE='local';
  const explanation=await conceptExplainer({concept:'Python list indexing'});
  console.log('Structured concept',explanation.keyPoints.length);
  const result=await aiResourceSummarizer({resourceContent:'A Python list holds an ordered sequence. The first position has index zero. Negative indices count backwards.'});
  console.log('Summary characters',result.summary.length);
}
run().catch(e=>{console.error(e);process.exitCode=1;});
