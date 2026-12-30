import { topics } from '../learning';
import { classify, lessons, kinds, examples } from '../mentor';

const tokens = (text: string) => new Set(text.toLowerCase().match(/[a-z][a-z0-9_]{2,}/g) ?? []);
const corpus = [
  ...kinds.map(id => ({
    id: 'mentor/'+id, title: lessons[id].title, text: lessons[id].hints.join(' '),
    terms: lessons[id].pattern.source.replace(/[^a-z0-9]+/gi,' '),
  })),
  ...topics.map((t,i) => ({
    id: 'python/'+i, title: 'Python · '+t.name, text: t.lesson,
    terms: ['arithmetic division divisor remainder zero','comparison boolean conditional','iteration range loop','index array slice indexerror'][i],
  })),
].map(d => ({ ...d, words: tokens(d.title+' '+d.text+' '+d.terms) }));

// Teacher-authored traces only match the exact, unedited worked examples.
const traces = [
  ['The list has length 3. The attempted index is 3, but valid indices are 0, 1 and 2. Preserve the goal of reading the last price, 24.', 'For a nonempty Python list, use a negative index to reach the last item directly.', 'For [12, 18, 24] expect 24. For [7] expect 7. Handle an empty list before indexing.'],
  ['JavaScript distinguishes total from Total. Only the lowercase name was declared.', 'Choose one spelling and use it at both sites.', 'Declaring a total of 15 and reading that same binding should print 15.'],
  ['The input is the string 18. Adding an integer to that string fails before printing.', 'Convert a valid numeric value before doing arithmetic.', 'With the text 18 and an increment of 1, expect the number 19.'],
  ['Java integer division by zero throws before printing the quotient.', 'Check the divisor before dividing and report a zero input.', 'For count 2 expect 5. For count 0 use the error branch.'],
  ['The Python if header needs a colon before its indented body.', 'Check the header terminator and the indentation separately.', 'The true branch should print Ready once.'],
  ['The recursive call goes from 5 to 4 and eventually past zero without stopping.', 'Consider an iterative countdown with a lower bound.', 'Starting at zero should terminate without another recursive call.'],
];
export function workedExample(language:string,diagnostic:string,code:string){
  const i=examples.findIndex(e=>e.language===language && e.code===code && e.diagnostic===diagnostic);
  if(i<0)return null;
  const [trace,alternative,test]=traces[i];
  return {trace,alternative,test};
}

// Local lexical retrieval with a diagnostic anchor and inverse document frequency.
export function retrieve(language: string, diagnostic: string, code: string) {
  const kind = classify(diagnostic);
  const anchor = 'mentor/'+kind;
  const query = tokens(diagnostic+' '+code+' '+(kind==='other'?'':lessons[kind].title));
  const candidates = corpus.filter(d => !d.id.startsWith('python/') || /^python|^py$/i.test(language));
  const ranked = candidates.map(d => {
    let score=0;
    for(const word of d.words) if(query.has(word)) {
      const df=corpus.filter(x=>x.words.has(word)).length;
      score+=Math.log((1+corpus.length)/(1+df));
    }
    return {id:d.id,title:d.title,text:d.text,score};
  }).sort((a,b)=>b.score-a.score);
  const selected = [ranked.find(d=>d.id===anchor)!, ...ranked.filter(d=>d.id!==anchor && d.score>=1.25).slice(0,1)]
    .map(({id,title,text})=>({id,title,text}));
  const worked=workedExample(language,diagnostic,code);
  if(worked)selected.push({id:'example/'+kind,title:'Worked trace',text:worked.trace});
  return selected;
}
