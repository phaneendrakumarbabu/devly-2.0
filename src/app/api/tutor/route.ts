import {authenticatedLearner} from '../../../lib/server/learner';
import {teach} from '../../../lib/server/tutor';

export async function POST(req:Request){
  const origin=req.headers.get('origin')??'';
  const local=process.env.NODE_ENV==='development' &&
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) &&
    new URL(origin).host===req.headers.get('host');
  const uid=await authenticatedLearner(req);
  if(!uid && (!local || req.headers.has('authorization')))return new Response(null,{status:401});
  if(Number(req.headers.get('content-length'))>32000)return new Response(null,{status:413});
  const body=await req.json().catch(()=>null);
  if(!uid && body?.mode!=='local')return new Response(null,{status:403});
  return teach(uid??'local-workstation',body);
}
