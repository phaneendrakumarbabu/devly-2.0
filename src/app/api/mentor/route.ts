import { authenticatedLearner } from '../../../lib/server/learner';
import { hybridReply } from '../../../lib/server/hybrid-mentor';
import { examples } from '../../../lib/mentor';

export async function POST(req:Request){
  if(process.env.NEXT_PUBLIC_LEARNING_DEMO==='1')return new Response(null,{status:503});
  // In local development only, allow a fixed example without accepting any guest code.
  const url=new URL(req.url);
  if(process.env.NODE_ENV==='development' && url.searchParams.has('example')){
    const origin=req.headers.get('origin');
    const id=url.searchParams.get('example') ?? '';
    if(!origin || !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
       new URL(origin).host!==req.headers.get('host') || !/^\d$/.test(id) || !examples[Number(id)])
      return new Response(null,{status:403});
    return hybridReply('dev-examples',{...examples[Number(id)],repeats:0,route:'local'});
  }
  const user=await authenticatedLearner(req);
  if(!user)return new Response(null,{status:401});
  return hybridReply(user,await req.json().catch(()=>null));
}
