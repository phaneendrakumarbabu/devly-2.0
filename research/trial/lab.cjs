const http=require('node:http');
const {randomUUID}=require('node:crypto');
const {day,modes,topics,examples,allocator,fresh,question,step,windowAt}=require('./engine.cjs');
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function button(a,t,alt=false){
 return '<button name="action" value="'+a+'" class="'+(alt?'alt':'')+'">'+esc(t)+'</button>';
}
function view(s,now){
 const title=t=>'<h1>'+esc(t)+'</h1>';
 const score=s.follow.filter(Boolean).length;
 switch(s.stage){
 case 'information':return title('Python practice study')+
 '<p>Staff walkthrough for an adult college pilot. No real enrollment or consent is possible here. Use invented answers only.</p><ol><li>Try eight diagnostic questions.</li><li>Rehearse seven adaptive practice decisions.</li><li>Preview a delayed quiz using the simulated clock.</li></ol><p>Responses stay in memory until reset, withdrawal or server shutdown. Do not share this workstation.</p>'+button('simulate','Simulate eligibility and consent');
 case 'plan':return title('Choose your support')+
 '<p>Practice '+(s.events.length+1)+' of 7 · Suggested mode <strong>'+s.policy.base+'</strong></p>'+
 (s.policy.offer?'<aside>Want more help? You can try <b>'+s.policy.offer+'</b> for this question.</aside>':'')+
 '<p>Guided includes a worked example. Standard includes a review. Challenge lets you predict before revealing choices.</p>'+
 modes.map(m=>button(m,m,m!==s.policy.base)).join('');
 case 'baseline':case 'follow':case 'challenge':case 'practice':{
  if(s.stage==='follow'&&windowAt(s,now)!=='open')return title('Follow-up window closed');
  const q=question(s);
  const practice=['practice','challenge'].includes(s.stage);
  const i=require('../../src/lib/learning.ts').nextItem(s.history).topic;
  const heading=practice?topics[i].name+' · '+s.mode:s.stage==='baseline'?'Diagnostic '+(s.history.length+1)+' of 8':'Delayed quiz '+(s.follow.length+1)+' of 8';
  const hint=practice&&s.mode!=='Challenge'?'<aside>'+esc(s.mode==='Guided'?examples[i]:topics[i].lesson)+'</aside>':'';
  return title(heading)+hint+'<p>'+esc(q.prompt)+'</p><pre>'+esc(q.code)+'</pre>'+
   (s.stage==='challenge'?button('reveal','Reveal choices'):q.options.map((o,k)=>button('answer'+k,o,true)).join(''));
 }
 case 'feedback':return title('Practice feedback')+'<p>'+esc(s.feedback)+'</p>'+button('next','Continue');
 case 'survey':return title('How useful was the support?')+'<p>Optional · 1 means not useful and 5 means very useful.</p>'+[1,2,3,4,5].map(i=>button(i,i,true)).join('')+button('skip','Skip');
 case 'wait':return title('Return for the delayed quiz')+'<p>Target day 7. The rehearsal accepts returns from day 6 until just before day 9 after practice.</p>'+button('advance','Simulate day 7 and open quiz');
 case 'withdrawn':return title('Walkthrough stopped')+'<p>This session’s responses have been discarded.</p>';
 case 'complete':return title('Rehearsal complete')+'<p>Invented responses only. Do not report these scores as student outcomes.</p><pre>Condition '+s.arm+'\nDiagnostic '+s.baseline+'/8\nDelayed quiz '+score+'/8\nInvitations '+s.events.filter(e=>e.offer).length+'\nSelected offered mode '+s.events.filter(e=>e.accepted).length+'</pre>';
 }
}
function createLab(){
 const assign=allocator();
 let s=fresh(),token=randomUUID(),offset=0;
 return http.createServer(async(req,res)=>{
  const host='127.0.0.1:'+req.socket.localPort;
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'");
  const fail=code=>{res.writeHead(code);res.end('Return to the rehearsal home page.');};
  if(req.headers.host!==host||req.url!=='/')return fail(404);
  if(req.method==='POST'){
   if(req.headers.origin!=='http://'+host)return fail(403);
   let body='';
   for await(const part of req){body+=part;if(body.length>512)return fail(413);}
   const input=new URLSearchParams(body);
   if(input.get('token')!==token)return fail(409);
   let action=input.get('action');
   try{
    if(action==='reset'){s=fresh();offset=0;}
    else{
     if(action==='advance' && s.stage==='wait'){
      offset=s.finished+7*day-Date.now();action='return';
     }
     s=step(s,action,Date.now()+offset,assign);
    }
    token=randomUUID();
   }catch{return fail(400);}
   res.writeHead(303,{Location:'/'});return res.end();
  }
  if(req.method!=='GET')return fail(405);
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Devly · Pilot rehearsal</title>
  <style>body{font:17px/1.55 system-ui;color:#162f40;background:#eef4f5;margin:0}main{max-width:620px;margin:6vh auto;padding:30px;background:white;border-radius:20px}header{color:#08675e;font-size:14px;font-weight:750;letter-spacing:.04em}h1{font-size:29px;line-height:1.15}button{padding:12px 18px;margin:4px;border:1px solid #08675e;border-radius:9px;background:#08675e;color:white;cursor:pointer;font:bold 16px system-ui}button.alt{color:#08675e;background:#fff}button:hover,button:focus{outline:3px solid #e7b658}pre,aside{padding:16px;border-radius:10px;white-space:pre-wrap}pre{background:#102f40;color:#d7fff2}aside{background:#e0f6ec}footer{border-top:1px solid #ddd;margin-top:24px;padding-top:14px}footer button{font-size:13px}</style>
  <main><header>DEVLY / STAFF REHEARSAL · ENROLLMENT CLOSED</header><form method="post"><input type="hidden" name="token" value="${token}">${view(s,Date.now()+offset)}<footer>${!['information','withdrawn'].includes(s.stage)?button('withdraw','Simulate withdrawal',true):''}${button('reset','Reset walkthrough',true)}</footer></form></main></html>`);
 });
}
module.exports={createLab};
if(require.main===module)createLab().listen(4014,'127.0.0.1',()=>console.log('Staff rehearsal only · http://127.0.0.1:4014 · Enrollment closed'));
