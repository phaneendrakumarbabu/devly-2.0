import { respond } from '../src/lib/server/mentor-advice';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { classify, lessons, examples, logSchema, adviceSchema, addEvent, frequencies, type Event } from '../src/lib/mentor';
import { POST } from '../src/app/api/mentor/route';

test('classifies the example diagnostics and supports traceback and compiler formats', () => {
  assert.deepEqual(examples.map(e => classify(e.diagnostic)), ['bounds','name','type','division','syntax','recursion']);
  assert.equal(classify('IndexError: list index out of range\nDuring handling\nTypeError: unsupported operand'), 'type');
  assert.equal(classify('error: use of undeclared identifier foo'), 'name');
  assert.equal(classify('java.lang.ArrayIndexOutOfBoundsException'), 'bounds');
  assert.equal(classify('unexpected result'), 'other');
});

test('each category has progressive hints and a single valid drill answer', () => {
  for (const lesson of Object.values(lessons)) {
    assert.equal(new Set(lesson.hints).size, 3);
    assert.equal(new Set(lesson.options).size, 3);
    assert.ok(lesson.options[lesson.answer]);
    assert.ok(lesson.why.length > 12);
  }
});

test('metadata excludes raw code and diagnostics, malformed Gemini feedback is rejected', () => {
  const entry = { id: randomUUID(), kind: 'division' };
  assert.ok(logSchema.safeParse(entry).success);
  for (const extra of [{code:'secret'}, {diagnostic:'log'}, {kind:'unknown'}, {learner:'x'}]) {
    assert.equal(logSchema.safeParse({...entry,...extra}).success,false);
  }
  const valid = { hints: ['one','two','three'], test:'Try zero', alternative:'Use a guard' };
  assert.ok(adviceSchema.safeParse(valid).success);
  assert.equal(adviceSchema.safeParse({...valid,hints:['one']}).success,false);
});

test('reopening a report does not inflate counts and recent history is bounded', () => {
  let list: Event[] = [];
  for (let i=0;i<35;i++) list = addEvent(list,{id:randomUUID(),kind:i < 10 ? 'name' : 'syntax', at:i});
  assert.equal(list.length,30);
  assert.deepEqual(addEvent(list,list[4]), list);
  assert.deepEqual(frequencies(list), [{kind:'syntax',count:25},{kind:'name',count:5}]);
});

test('Gemini requests need authentication and are disabled for the local demo', async () => {
  const req = new Request('http://localhost/api/mentor',{ method:'POST' });
  const previous = process.env.NEXT_PUBLIC_LEARNING_DEMO;
  try {
    delete process.env.NEXT_PUBLIC_LEARNING_DEMO;
    assert.equal((await POST(req)).status,401);
    process.env.NEXT_PUBLIC_LEARNING_DEMO='1';
    assert.equal((await POST(req)).status,503);
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_LEARNING_DEMO;
    else process.env.NEXT_PUBLIC_LEARNING_DEMO = previous;
  }
});

test('mentor passes validated inputs to the model and handles invalid or unavailable output', async () => {
  const make = (code = 'print(values[3])') => new Request('http://localhost/api/mentor', {
    method: 'POST', body: JSON.stringify({code, diagnostic:'IndexError: list index out of range', language:'python', repeats:2}),
  });
  const advice = { hints: ['Count the items','Trace index 3','Stop before the length'],
    alternative: 'Iterate over the elements', test: 'Try the empty list' };
  let prompt = '';
  const ok = await respond(make(), async input => { prompt = input.prompt; return advice; });
  assert.equal(ok.status, 200);
  assert.equal(JSON.parse(prompt).topic, 'Index out of range');
  assert.equal(JSON.parse(prompt).recentOccurrences, 2);
  assert.deepEqual(await ok.json(), advice);
  assert.equal((await respond(make(), async () => ({ hints: [] }))).status, 503);
  assert.equal((await respond(make(), async () => { throw new Error('Unavailable'); })).status, 503);
  assert.equal((await respond(make('x'.repeat(6001)), async () => advice)).status, 400);
});
