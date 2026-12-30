import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextItem, nextItemFair, type Attempt } from '../src/lib/learning';
import { extendedTopics, extendedItemCount } from '../src/lib/extended-bank';
import { verifyHintAgainstDiagnostic, sanitizeMentorAdvice } from '../src/lib/server/hybrid-mentor';
import { lessonContext } from '../src/lib/server/tutor';
import { hardQuestions, getChallengeSet } from '../src/lib/hard-questions';
import { actionSchema } from '../src/lib/classroom';

test('verifyHintAgainstDiagnostic replaces explicitly mismatched diagnoses', () => {
  const wrong = {
    hints: ['Check ZeroDivisionError on line 2.', 'Your divisor may be zero.', 'Guard the division.'],
    alternative: 'Avoid dividing by zero.',
    test: 'Pass 0 as divisor.',
  };
  const checked = verifyHintAgainstDiagnostic('IndexError: list index out of range', wrong);
  assert.equal(checked.verified, false);
  assert.match(checked.answer.hints.join(' '), /index/i);
  assert.match(checked.verificationNote, /division.*bounds/i);
});

test('verifyHintAgainstDiagnostic preserves aligned hints', () => {
  const aligned = {
    hints: ['Which index causes IndexError?', 'Trace the last loop step.', 'Stop before length.'],
    alternative: 'Iterate over elements directly.',
    test: 'Try an empty list.',
  };
  const checked = verifyHintAgainstDiagnostic('IndexError: list index out of range', aligned);
  assert.equal(checked.verified, true);
  assert.deepEqual(checked.answer, aligned);
});

test('extended bank adds 4 topics and 56 unique curated items (84 total)', () => {
  assert.equal(extendedTopics.length, 4);
  assert.equal(extendedItemCount, 56);
  const codes = new Set<string>();
  for (const t of extendedTopics) {
    assert.ok(t.items.length >= 14);
    for (const item of t.items) {
      assert.ok([0, 1, 2].includes(item.answer));
      assert.equal(item.options.length, 3);
      assert.ok(item.explanation.length > 0);
      codes.add(item.code);
    }
  }
  assert.equal(codes.size, extendedItemCount);
});

test('nextItemFair balances Decisions vs Loops ties across seeds reproducibly', () => {
  const base: Attempt[] = [];
  for (let i = 0; i < 8; i++) base.push({ ...nextItem(base)!, correct: true, at: i });
  for (let i = 0; i < 3; i++) base.push({ ...nextItem(base)!, correct: true, at: 8 + i });
  let dec = 0, loo = 0;
  for (let seed = 0; seed < 40; seed++) {
    const pick = nextItemFair(base, seed)!;
    assert.equal(pick.topic, nextItemFair(base, seed)!.topic);
    if (pick.topic === 1) dec++;
    if (pick.topic === 2) loo++;
  }
  assert.ok(dec > 0 && loo > 0, `Expected both Decisions (${dec}) and Loops (${loo}) to be picked`);
});

test('sanitizeMentorAdvice strips echoed prompt labels', () => {
  const raw = {
    hints: [
      'Locate issue with a question: Which index fails?',
      'Trace actual values: Check i at the end of the loop.',
      'Suggest minimal repair: Stop before len(nums).',
    ],
    alternative: 'Iterate over elements directly.',
    test: 'Try an empty list.',
  };
  const out = sanitizeMentorAdvice(raw, 'IndexError: list index out of range');
  assert.equal(out.hints[0], 'Which index fails?');
  assert.equal(out.hints[1], 'Check i at the end of the loop.');
  assert.equal(out.hints[2], 'Stop before len(nums).');
});

test('sanitizeMentorAdvice preserves benign newlines in test and scrubs full function leaks', () => {
  const qwenLike = {
    hints: ['Check your loop bound.', 'Trace the last index.', 'Stop before length.'],
    alternative: 'Loop over values directly.',
    test: 'print(total([2, 4, 6]))\n# Expected output: 12',
  };
  const norm = sanitizeMentorAdvice(qwenLike, 'IndexError: list index out of range');
  assert.equal(norm.test, 'print(total([2, 4, 6])) # Expected output: 12');

  const leaked = {
    hints: ['Check scope inside build().', 'Trace result.', 'Return the local value.'],
    alternative: 'Pass values via return.',
    test: 'def build():\n    result = 42\n    return result\nprint(build())',
  };
  const scrubbed = sanitizeMentorAdvice(leaked, "NameError: name 'result' is not defined");
  assert.ok(!scrubbed.test.includes('def build'));
  assert.equal(scrubbed.hints[0], 'Check scope inside build().');
});

test('tutor lessonContext matches all 4 Extended Track topics', () => {
  assert.equal(lessonContext('Why are Python strings immutable?', '')[0].name, 'Strings');
  assert.equal(lessonContext('Why does my function return None?', '')[0].name, 'Functions');
  assert.equal(lessonContext('How does dict.get avoid KeyError?', '')[0].name, 'Dictionaries');
  assert.equal(lessonContext('How do try/except and finally work?', '')[0].name, 'Error Handling');
});

test('hard challenge bank covers all 6 CS subjects (56 valid intermediate/hard questions)', () => {
  assert.equal(hardQuestions.length, 56);
  for (const subj of ['python', 'javascript', 'java', 'cpp', 'sql', 'dsa'] as const) {
    assert.ok(getChallengeSet('intermediate', 'all', subj).length >= 4, `Missing intermediate for ${subj}`);
    assert.ok(getChallengeSet('hard', 'all', subj).length >= 4, `Missing hard for ${subj}`);
  }
  assert.equal(getChallengeSet('standard').length, 0);
  const codes = new Set<string>();
  for (const q of hardQuestions) {
    assert.equal(q.options.length, 4);
    assert.ok([0, 1, 2, 3].includes(q.answer));
    assert.ok(q.explanation.length > 0);
    codes.add(q.subject + ':' + q.code);
  }
  assert.equal(codes.size, 56);
  assert.equal(
    actionSchema.safeParse({
      action: 'publish',
      classId: '11111111-1111-4111-8111-111111111111',
      title: 'SQL Hard Exam',
      subject: 'sql',
      target: 4,
      due: '2099-12-31',
      difficulty: 'hard',
      topicFocus: 'decisions',
      minPassRate: 85,
      instructions: 'Watch NULLs carefully.',
    }).success,
    true
  );
  assert.equal(
    actionSchema.safeParse({
      action: 'rotate_invite',
      classId: '11111111-1111-4111-8111-111111111111',
    }).success,
    true
  );
});

test('proctoring action schema validates events and rejects unknown event types', () => {
  assert.equal(
    actionSchema.safeParse({
      action: 'log_proctor_event',
      classId: '11111111-1111-4111-8111-111111111111',
      assignment: '22222222-2222-4222-8222-222222222222',
      eventType: 'tab_switch',
      detail: 'Switched browser tab',
      violations: 1,
    }).success,
    true
  );
  assert.equal(
    actionSchema.safeParse({
      action: 'log_proctor_event',
      classId: '11111111-1111-4111-8111-111111111111',
      eventType: 'disqualified',
      score: 2,
      total: 8,
      violations: 3,
    }).success,
    true
  );
  assert.equal(
    actionSchema.safeParse({
      action: 'log_proctor_event',
      classId: '11111111-1111-4111-8111-111111111111',
      eventType: 'invalid_event',
      violations: 1,
    }).success,
    false
  );
  assert.equal(
    actionSchema.safeParse({
      action: 'clear_proctor_logs',
      classId: '11111111-1111-4111-8111-111111111111',
    }).success,
    true
  );
});
