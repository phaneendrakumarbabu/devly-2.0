import assert from 'node:assert/strict';
import { test } from 'node:test';
import { careerPaths } from '../src/lib/career-paths';
import { skillNames, targets, roleIds, extract, match, rank, planSchema, roadmap, resumeTips } from '../src/lib/placement';
import { checkAnswer, prompts } from '../src/lib/interview';
import { POST } from '../src/app/api/placement/route';
import { interviewFeedback } from '../src/lib/server/interview-feedback';

const plan = planSchema.parse({role:'data-scientist',skills:['SQL'],requirements:['Python','SQL'],days:14,done:[]});

test('word boundaries, aliases and job coverage are deterministic', () => {
  const result = extract('JavaScript, JavaScript, React Native, C++, C#, K8s, PostgreSQL and NoSQL');
  for (const name of ['Java','React','SQL','Go']) assert.ok(!result.includes(name));
  for (const name of ['JavaScript','React Native','C++','C#','Kubernetes','PostgreSQL']) assert.ok(result.includes(name));
  assert.equal(match(result,['C++','C++','Java']).percent,50);
  assert.equal(match(result,[]).percent,null);
  assert.deepEqual(extract('Built Python projects using SQL and Pandas. Analysed 400 records.'),['Python','SQL','Pandas']);
  assert.ok(!extract('I documented the rest of the work.').includes('REST APIs'));
  assert.equal(rank(targets['data-scientist'])[0].role,'data-scientist');
  assert.equal(resumeTips('Built projects with 18 unit tests').length,0);
});

test('all seven career paths include a task for each template skill and three interview prompts', () => {
  assert.deepEqual([...roleIds].sort(),careerPaths.map(c => c.slug).sort());
  for (const role of roleIds) {
    const requirements=targets[role];
    assert.ok(requirements.every(s => skillNames.includes(s)));
    assert.equal(roadmap({...plan,skills:requirements,requirements,role,days:30}).length,30);
    const questions = prompts(role,requirements[0]);
    assert.equal(questions.length,3);
    assert.ok(questions.every(q => q.cues.length===3));
  }
});

test('the plan prioritises gaps and excludes résumé text and invalid completion markers', () => {
  const days = roadmap(plan,'Loops');
  assert.equal(days.length,14);
  assert.equal(days[0].skill,'Python');
  assert.match(days[0].task,/loops/);
  for (const extra of [{resume:'private'},{done:[15]},{done:[2,2]},{role:'constructor'},{requirements:[]},{skills:['secret']}]) {
    assert.equal(planSchema.safeParse({...plan,...extra}).success,false);
  }
});

test('interview checklist and AI feedback only use approved fields', async () => {
  const question = prompts('backend-developer','Java')[0];
  assert.ok(checkAnswer(question,'Use an idempotency key with a unique constraint, then test simultaneous requests.').every(c => c.hit));
  const req = (extra = {}) => new Request('http://localhost/api/placement',{method:'POST',body:JSON.stringify({
    role:plan.role,focus:'Python',answers:['a','b','c'],...extra,
  })});
  const feedback = {strengths:'clear',improvements:['one','two','three'],followUp:'Example?'};
  const good = await interviewFeedback(req(),async prompt => {
    assert.equal(JSON.parse(prompt).responses.length,3);
    return feedback;
  });
  assert.deepEqual(await good.json(),feedback);
  assert.equal((await interviewFeedback(req({resume:'private'}),async()=>feedback)).status,400);
  assert.equal((await interviewFeedback(req(),async()=>({}))).status,503);
  assert.equal((await POST(req())).status,401);
});
