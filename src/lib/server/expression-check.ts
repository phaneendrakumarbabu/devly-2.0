// A small expression grammar, never an interpreter for arbitrary source.
// Nodes are lazy so an unselected conditional branch cannot trigger division by zero.
type Value=number|number[];
type Node=()=>Value;
function integer(n:Value){
  if(typeof n!=='number'||!Number.isSafeInteger(n)||Math.abs(n)>1_000_000)throw Error('integer limit');
  return n;
}
export function calculate(expr:string,variable:string,x:number){
  if(expr.length>180)throw Error('length');
  integer(x);
  const tokens=expr.match(/[a-zA-Z_]\w*|\d+|\/\/|[=<>!]=|\S/g)??[];
  if(tokens.length>80)throw Error('size');
  let i=0;
  const accept=(s:string)=>tokens[i]===s&&++i>0;
  const need=(s:string)=>{if(!accept(s))throw Error('expected '+s);};
  const steps:string[]=[];
  function record(label:string,n:number){
    steps.push(label+' = '+integer(n));
    return n;
  }
  function sequence(end:string){
    const values:Node[]=[];
    if(!accept(end)){
      do{values.push(expression());}while(accept(',')&&tokens[i]!==end);
      need(end);
    }
    return ()=>values.map(v=>integer(v()));
  }
  function atom():Node{
    const t=tokens[i++];
    if(t==='('){const node=expression();need(')');return node;}
    if(t==='[')return sequence(']');
    if(t===variable)return ()=>x;
    if(/^(0|[1-9]\d*)$/.test(t))return ()=>integer(Number(t));
    if(t==='range'){
      need('(');const values=sequence(')');
      return ()=>{
        const args=values();
        const [start,end,step=1]=args.length===1?[0,args[0]]:args;
        if(!args.length||args.length>3||step===0)throw Error('range');
        const list:number[]=[];
        for(let j=start;step>0?j<end:j>end;j+=step){
          if(list.length>=1000)throw Error('range limit');
          list.push(j);
        }
        steps.push('range('+args.join(', ')+') contains '+list.length+' values (stop excluded)');
        return list;
      };
    }
    if(t==='len'||t==='sum'){
      need('(');const arg=expression();need(')');
      return ()=>{
        const list=arg();
        if(!Array.isArray(list))throw Error('sequence');
        return record(t+'('+(list.length<=8?'['+list.join(', ')+']':'sequence')+')',
          t==='len'?list.length:list.reduce((a,b)=>a+b,0));
      };
    }
    throw Error('unsupported');
  }
  function unary():Node{
    if(accept('-')){const a=unary();return ()=>-integer(a());}
    if(accept('+')){const a=unary();return ()=>integer(a());}
    const node=atom();
    if(!accept('['))return node;
    const key=expression();need(']');
    return ()=>{
      const list=node(),k=integer(key());
      if(!Array.isArray(list))throw Error('index');
      const index=k<0?list.length+k:k;
      return record('item at zero-based index '+index,list[index]);
    };
  }
  function binary(next:()=>Node,ops:string[]):Node{
    let node=next();
    while(ops.includes(tokens[i])){
      const left=node,op=tokens[i++],right=next();
      node=()=>{
        const a=integer(left()),b=integer(right());
        const value=op==='+'?a+b:op==='-'?a-b:op==='*'?a*b:
          op==='//'?Math.floor(a/b):a-b*Math.floor(a/b);
        return record(a+' '+op+' '+b,value);
      };
    }
    return node;
  }
  const product=()=>binary(unary,['*','//','%']);
  const add=()=>binary(product,['+','-']);
  function expression():Node{
    const yes=add();
    if(!accept('if'))return yes;
    const left=add(),op=tokens[i++];
    if(!['==','!=','<','>','<=','>='].includes(op))throw Error('condition');
    const right=add();need('else');const no=expression();
    return ()=>{
      const a=integer(left()),b=integer(right());
      const ok=op==='=='?a===b:op==='!='?a!==b:op==='<'?a<b:op==='>'?a>b:op==='<='?a<=b:a>=b;
      steps.push(a+' '+op+' '+b+' is '+(ok?'True':'False'));
      return ok?yes():no();
    };
  }
  const node=expression();
  if(i!==tokens.length)throw Error('trailing input');
  const result=integer(node());
  return {result,steps:steps.slice(-5)};
}

function extract(text:string){
  // Preserve the complete expression (including list commas) until a sentence boundary.
  const inline=[...text.matchAll(/`([^`\n]+)`/g)].map(m=>m[1].trim())
    .filter(s=>!/^\w\s*=\s*-?\d+$/.test(s));
  if(inline.length>1&&!/\b(?:now|instead|change|replace)\b/i.test(text))return;
  if(inline.length)return inline.at(-1);
  const marked=[...text.matchAll(/\b(?:expression\s*(?:is\b|:)|(?:evaluate|calculate|compute)\s+(?!(?:this |the )?(?:Python )?expression\b)|(?:what(?:'s| is| does)|how much is|find)\s+(?:(?:the )?(?:value|result|output) of\s+)?(?!(?:that|the same|it|this)\b))([^.?!;\n]+)(?=$|[.?!;](?:\s|$))/gi)];
  let value=marked.map(m=>m[1].trim()).filter(s=>!/^(?:it|that|the same|this|the result|the value|again)\b/i.test(s)).at(-1);
  if(!value){
    const last=text.split(/(?:\b[a-z]\s*(?:=|to\b|is\b)\s*-?\d+\s*[,;:]\s*)/i);
    if(last.length>1)value=last.at(-1)?.split(/[.?!;\n]/)[0]?.trim();
  }
  if(!value)return;
  value=value.replace(/\s+(?:when|for|with|if)\s+[a-z]\s*=\s*-?\d+.*$/i,'')
    .replace(/\s+(?:(?:return|give|evaluate to)(?:\s+now)?|now|instead|again|in python)$/i,'').trim();
  if(/^(?:it|that|the same|this|the result|the value|again)\b/i.test(value))return;
  return value;
}
export function resolveMath(question:string,history:{question:string}[]){
  if(/\b(?:hint only|without (?:the )?answer|do not (?:give|solve)|don.t (?:give|solve))\b/i.test(question))return;
  const assignments=[...question.matchAll(/\b([a-z])\s*(?:=|to\b|is\b)\s*(-?\d+)\b/gi)];
  const assignment=assignments.at(-1);
  if(!assignment||assignments.some(a=>a[1]!==assignment[1]))return;
  const [,variable,value]=assignment;
  if(/^(?:\.\d|\s*[-+*/%])/.test(question.slice(assignment.index!+assignment[0].length)))return;
  let expr=extract(question);
  if(!expr&&/\b(same|instead|now|again|what if|change|it|this time)\b/i.test(question)){
    for(const h of history.slice().reverse()){
      expr=extract(h.question);
      if(expr)break;
      if(!/\b(same|instead|now|again|what if|change|this time)\b/i.test(h.question))break;
    }
    if(!expr)return {missing:true} as const;
  }
  if(!expr||!new RegExp('\\b'+variable+'\\b').test(expr))return;
  try{
    return {missing:false,expr,variable,x:Number(value),...calculate(expr,variable,Number(value))} as const;
  }catch{return;}
}