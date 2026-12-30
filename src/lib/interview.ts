import { z } from 'zod';
import { roleIds, skillNames } from './placement';

type Rubric = [string, RegExp];
export type Prompt = { text: string; cues: Rubric[] };

const technical: Record<string, [string,Rubric,Rubric]> = {
  'frontend-developer': ['Users see stale search results after typing quickly. How would you investigate and fix this?',
    ['Explain overlapping requests', /race|stale|order|previous|concurrent|overlap/i], ['Choose a request control', /abort|cancel|request id|sequence|latest|debounce/i]],
  'backend-developer': ['A client retries a payment request after a timeout. How would you avoid charging twice?',
    ['Address duplicate requests', /idempoten|duplicate|retry|retries/i], ['Describe how to store the outcome', /transaction|unique|constraint|persist|database|record/i]],
  'full-stack-developer': ['A submitted form creates two records. What would you change on the client and server?',
    ['Prevent repeat submissions', /disable|pending|loading|debounce|button/i], ['Enforce a server guarantee', /idempoten|unique|constraint|dedup|transaction/i]],
  'data-scientist': ['Your model scores well during training but poorly on new data. How would you diagnose it?',
    ['Check how the data was split', /split|leakage|validation|holdout|held.out/i], ['Name a likely cause or intervention', /overfit|shift|regulari[sz]|drift|variance/i]],
  'devops-engineer': ['A new release increases latency. How would you respond and prevent a repeat?',
    ['Identify a monitoring signal', /metrics?|logs?|traces?|percentile|p95/i], ['Describe a recovery strategy', /roll.?back|revert|canary|blue.green|feature flag/i]],
  'ui-ux-designer': ['Users abandon checkout halfway through. How would you investigate and redesign it?',
    ['Gather user evidence', /interview|research|funnel|analytics|observe/i], ['Evaluate a design change', /prototype|experiment|usability|a\/b/i]],
  'mobile-developer': ['A mobile app loses a draft during a network outage. How would you preserve it?',
    ['Keep a local draft', /local|cache|sqlite|persist|storage/i], ['Handle reconnection', /sync|retry|reconnect|conflict|queue/i]],
};

export function prompts(role: string, focus: string): Prompt[] {
  const [text,first,second] = technical[role];
  return [
    { text, cues: [first,second,['Explain how you would verify the fix',/test|check|verif|measure|monitor|compare/i]] },
    { text: 'How would you use ' + focus + ' in a small project? Describe a design decision, an alternative and a way to check success.',
      cues: [['Describe something concrete',/project|app|service|user|dataset|feature|build|implement/i],
        ['Explain a trade-off',/because|instead|versus|trade.off|alternative|rather than/i],
        ['Include a success measure',/\d|metric|test|measure|feedback|improv/i]] },
    { text: 'Tell me about a time you disagreed with a teammate. What did you do and what happened?',
      cues: [['Set the context',/team|project|sprint|deadline|colleague|classmate/i],
        ['Explain your own action',/\bI (?:asked|suggested|proposed|shared|listened|built|discussed|organised|organized|tested|showed|compared)/i],
        ['Give an outcome or lesson',/result|learned|learnt|agreed|resolved|improved|reduced|delivered/i]] },
  ];
}

export function checkAnswer(prompt: Prompt, answer: string) {
  return prompt.cues.map(([label,pattern]) => ({label,hit:pattern.test(answer)}));
}

export const requestSchema = z.object({
  role: z.string().refine(s => roleIds.includes(s)),
  focus: z.string().refine(s => skillNames.includes(s)),
  answers: z.array(z.string().trim().min(1).max(1800)).length(3),
}).strict();
export const feedbackSchema = z.object({
  strengths: z.string().trim().min(1).max(500),
  improvements: z.array(z.string().trim().min(1).max(450)).length(3),
  followUp: z.string().trim().min(1).max(300),
});
export type InterviewFeedback = z.infer<typeof feedbackSchema>;
