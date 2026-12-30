import {writeFileSync} from 'node:fs';
import {forecast, initialModel} from '../src/lib/forecast';
import {nextItem, stage, topics, type Attempt} from '../src/lib/learning';

// Independent random stream per learner. Never opens the application database.
function simulate(id: number) {
  let seed = Math.imul(id + 1, 2654435761) ^ 137;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const skill = topics.map(() => 0.3 + random() * 0.55);
  let prior = initialModel();
  return [0, 1].map(() => {
    const history: Attempt[] = [];
    while (history.length < 100) {
      const step = nextItem(history);
      if (!step || stage(step.item) === 'final') break;
      const correct = random() < skill[step.topic];
      history.push({...step, correct, at: history.length});
      if (stage(step.item) === 'practice') {
        skill[step.topic] = Math.min(0.94, skill[step.topic] + 0.035);
      }
    }
    const result = forecast(history, prior);
    prior = result.model;
    let cursor = 0;
    return history.map(({topic,item,correct}) => {
      const pred = stage(item) === 'practice' ? result.rows[cursor++] : null;
      return [topic, item, Number(correct), pred?.baseline ?? null, pred?.probability ?? null];
    });
  });
}
writeFileSync('research/events.json', JSON.stringify({
  prerequisites: topics.map(t => t.requires),
  learners: Array.from({length: 1000}, (_, i) => simulate(i)),
}));
