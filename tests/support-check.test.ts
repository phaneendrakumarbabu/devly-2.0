import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nextItem, type Attempt} from '../src/lib/learning';
import {forecast, initialModel} from '../src/lib/forecast';
import {supportCheck} from '../src/lib/support-check';

function history(bits:string) {
  const h: Attempt[]=[];
  for (const b of bits) h.push({...nextItem(h)!, correct:b==='1', at:h.length});
  return h;
}

test('support check respects the audit window and rejects inconsistent histories',()=>{
  assert.equal(supportCheck(history('1111111')),null);
  assert.equal(supportCheck(history('111111110000000')),null);
  const h=history('11111111');
  h[0].topic=1;
  assert.equal(supportCheck(h),null);
});

test('first practice comparisons change only other topics and preserve actual records',()=>{
  const h=history('11110000');
  const prior=initialModel();
  const original=JSON.stringify([h,prior]);
  const a=supportCheck(h,prior)!;
  assert.equal(a.comparable,6);
  assert.equal(a.base,'Standard');
  assert.equal(a.offer,'Guided');
  assert.equal(a.switches,3);
  assert.ok(a.examples.every(e=>e.topic!==0));
  assert.equal(JSON.stringify([h,prior]),original);
  prior.weights[0]=20;
  const b=supportCheck(h,prior)!;
  assert.equal(b.probability,forecast(h,prior).upcoming!.probability);
  assert.equal(b.offer,null);
});

test('a changed next question and a changed earlier path are excluded separately',()=>{
  const before=supportCheck(history('01100000111'))!;
  const after=supportCheck(history('011000001110'))!;
  assert.ok(before.changedTarget>0);
  assert.ok(after.changedPath>0);
  for (const a of [before,after]) assert.equal(a.changedPath+a.changedTarget+a.comparable,6);
});

test('a stronger forecast never triggers removal of help',()=>{
  const a=supportCheck(history('00000000'))!;
  assert.equal(a.base,'Guided');
  assert.equal(a.offer,null);
});