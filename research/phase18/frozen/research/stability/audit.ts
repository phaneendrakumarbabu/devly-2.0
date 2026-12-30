import {nextItem, diagnosticSize, type Attempt} from '../../src/lib/learning';
import {auditDepth, supportCheck} from '../../src/lib/support-check';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const results = [];
for (let depth = 0; depth <= auditDepth; depth++) {
  const rows = [];
  let changedPath=0, changedTarget=0, comparable=0, switches=0, noComparison=0;
  for (let id=0; id < 2**(diagnosticSize+depth); id++) {
    const history: Attempt[]=[];
    for (const bit of id.toString(2).padStart(diagnosticSize+depth,'0')) {
      history.push({...nextItem(history)!,correct: bit==='1',at: history.length});
    }
    const a = supportCheck(history)!;
    assert.equal(a.changedPath + a.changedTarget + a.comparable, 6);
    assert.ok(a.switches<=a.comparable);
    changedPath+=a.changedPath; changedTarget+=a.changedTarget;
    comparable+=a.comparable; switches+=a.switches;
    if (!a.comparable) noComparison++;
    rows.push({sensitive: a.switches>0, offer: !!a.offer, eligible:a.base!=='Guided',
      gap: a.probability-(a.base==='Challenge'?0.75:0.5)});
  }
  // Same prompt budget per depth. Average over all ties at the boundary.
  const eligible=rows.filter(r=>r.eligible).sort((a,b)=>a.gap-b.gap);
  const offers=eligible.filter(r=>r.offer).length;
  const boundary=eligible[offers-1]?.gap;
  const strict=eligible.filter(r=>r.gap<boundary);
  const tied=eligible.filter(r=>r.gap===boundary);
  const hits=strict.filter(r=>r.offer).length+(offers-strict.length)*
    tied.filter(r=>r.offer).length/Math.max(1,tied.length);
  results.push({depth,histories:rows.length,changedPath,changedTarget,comparable,switches,
    noComparison,sensitive:rows.filter(r=>r.sensitive).length,eligible:eligible.length,offers,
    marginHits:hits,randomHits:offers**2/Math.max(1,eligible.length)});
}
console.table(results);
writeFileSync('research/phase18/frozen/results.json', JSON.stringify(results,null,2)+'\n');
