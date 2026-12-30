import { z } from 'zod';

// Labels remain stable across saved plans. The optional pattern handles common spellings.
const catalog: Record<string, [string, RegExp?]> = {
  HTML: ['Structure a page with a heading hierarchy and a labelled form.', /\bhtml5?\b/i],
  CSS: ['Rebuild a two-column layout with a mobile breakpoint.', /\bcss3?\b/i],
  JavaScript: ['Debounce a search input and handle an empty result.', /\b(?:javascript|js|es6)\b/i],
  TypeScript: ['Model loading, success and failure with a discriminated union.', /\b(?:typescript|ts)\b/i],
  React: ['Build a controlled form and a list with stable keys.', /\breact(?:\.?js)?\b(?!\s+native)/i],
  Vue: ['Build a filterable list using a computed property.', /\bvue(?:\.?js)?\b/i],
  Angular: ['Create a component that renders data from a service.'],
  'Next.js': ['Build a route with a loading state and an error boundary.', /\bnext\.?js\b/i],
  Accessibility: ['Navigate a form by keyboard and correct its focus order.', /\b(?:accessibility|a11y|wcag)\b/i],
  'Responsive design': ['Test a navigation bar at three viewport widths.', /\bresponsive (?:web )?(?:design|layout|ui|sites?)s?\b/i],
  'Node.js': ['Write an asynchronous endpoint and handle a failed dependency.', /\bnode\.?js\b/i],
  Python: ['Parse a small dataset and handle missing fields.', /\bpython(?:3)?\b/i],
  Java: ['Model a service with two implementations and a unit test.'],
  'Spring Boot': ['Create a controller with validation and a service layer.', /\bspring\s*boot\b/i],
  Go: ['Write a small worker pool and explain cancellation.', /\b(?:[Gg]olang|[Gg]o language|[Gg]o programming)\b|\bGo(?=,|$)/m],
  'C++': ['Compare a vector traversal and a hash table lookup.', /\bc\+\+(?!\w)/i],
  'C#': ['Write a typed service and test asynchronous failure.', /\bc#(?!\w)/i],
  'REST APIs': ['Specify a paginated endpoint and two error responses.', /\bREST\b|\b[Rr]est(?:ful|\s+[Aa][Pp][Ii]s?|\s+services?)\b/],
  SQL: ['Join orders to customers and calculate monthly totals.'],
  PostgreSQL: ['Compare a query plan before and after adding an index.', /\bpostgres(?:ql)?\b/i],
  MySQL: ['Design a pair of related tables with foreign keys.'],
  MongoDB: ['Compare embedding and referencing for a user profile.', /\bmongo(?:db)?\b/i],
  Redis: ['Cache a lookup with a time limit and an invalidation rule.'],
  Authentication: ['Diagram sign-in, expiry and sign-out for a sample app.', /\b(?:authentication|oauth2?|jwt)\b/i],
  Git: ['Create a feature branch and resolve a small merge conflict.'],
  Testing: ['Write a normal case, a boundary case and a failure test.', /\b(?:testing|unit tests?|integration tests?|jest|pytest|junit)\b/i],
  'Data structures': ['Compare a set and a list for duplicate detection.', /\b(?:data structures?|dsa)\b/i],
  Pandas: ['Clean a CSV and group rows by category.'],
  NumPy: ['Replace a loop with array operations and compare outputs.'],
  Statistics: ['Compare mean and median on a dataset with outliers.', /\b(?:statistics|statistical analysis)\b/i],
  'Machine learning': ['Train a baseline and evaluate on held-out examples.', /\b(?:machine learning|ml|scikit-learn)\b/i],
  'Data visualization': ['Present a trend with labelled axes and a written takeaway.', /\b(?:data visuali[sz]ation|tableau|power bi|matplotlib)\b/i],
  Docker: ['Package a small app and document its runtime settings.'],
  Kubernetes: ['Define a deployment and explain its readiness check.', /\b(?:kubernetes|k8s)\b/i],
  Linux: ['Locate the most frequent messages in a sample log.'],
  'CI/CD': ['Build a pipeline that checks tests before a release.', /\b(?:ci\s*\/?\s*cd|continuous integration|github actions|jenkins)\b/i],
  Terraform: ['Describe a reproducible environment and review a sample plan.'],
  AWS: ['Diagram storage, compute and logging for a small service.', /\b(?:aws|amazon web services)\b/i],
  Azure: ['Compare two hosting choices for a small application.'],
  GCP: ['Map a sample application to compute and storage services.', /\b(?:gcp|google cloud)\b/i],
  Figma: ['Build a reusable form component with two states.'],
  Wireframing: ['Sketch a three-screen checkout flow.', /\bwirefram(?:ing|es?)\b/i],
  Prototyping: ['Connect three screens in a clickable prototype.', /\bprototyp(?:ing|es?)\b/i],
  'User research': ['Draft five neutral questions about a workflow.', /\b(?:user research|user interviews?)\b/i],
  'Usability testing': ['Write a usability task and define success.'],
  'React Native': ['Build a list and details screen with navigation.'],
  Kotlin: ['Model screen state with a sealed class.'],
  Swift: ['Build a view with a list and detail screen.'],
  Flutter: ['Build a responsive screen and test a widget.'],
  Firebase: ['Map profile and progress data to separate collections.'],
};
export const skillNames = Object.keys(catalog);
export function extract(text: string): string[] {
  const source = text.normalize('NFKC').replace(/\s+/g,' ');
  return skillNames.filter(name => {
    const pattern = catalog[name][1];
    if (pattern) return pattern.test(source);
    return new RegExp('\\b' + name + '\\b','i').test(source);
  });
}

export const targets: Record<string, string[]> = {
  'frontend-developer': ['HTML','CSS','JavaScript','React','Responsive design','Accessibility','Git','Testing'],
  'backend-developer': ['Java','Spring Boot','REST APIs','SQL','Authentication','Testing','Git','Docker'],
  'full-stack-developer': ['JavaScript','React','Node.js','REST APIs','SQL','Git','Testing','Docker'],
  'data-scientist': ['Python','SQL','Pandas','NumPy','Statistics','Machine learning','Data visualization'],
  'devops-engineer': ['Linux','Git','Docker','Kubernetes','CI/CD','Terraform','AWS'],
  'ui-ux-designer': ['Figma','User research','Wireframing','Prototyping','Usability testing','Accessibility'],
  'mobile-developer': ['React Native','JavaScript','REST APIs','Firebase','Testing','Git'],
};
export const roleIds = Object.keys(targets);
const list = z.array(z.string().refine(s => skillNames.includes(s))).max(skillNames.length)
  .refine(v => new Set(v).size === v.length);
export const planSchema = z.object({
  role: z.string().refine(s => roleIds.includes(s)),
  skills: list,
  requirements: list.refine(v => v.length > 0),
  days: z.union([z.literal(14),z.literal(30)]),
  done: z.array(z.number().int().positive()).max(30),
}).strict().refine(p => p.done.every(d => d <= p.days) && new Set(p.done).size === p.done.length);
export type Plan = z.infer<typeof planSchema>;

export function match(skills: string[], required: string[]) {
  const unique = [...new Set(required)];
  const found = unique.filter(s => skills.includes(s));
  const gaps = unique.filter(s => !skills.includes(s));
  return { found, gaps, percent: unique.length ? Math.round(100 * found.length / unique.length) : null };
}

export function rank(skills: string[]) {
  return roleIds.map(role => ({ role, ...match(skills,targets[role]) }))
    .sort((a,b) => (b.percent ?? 0) - (a.percent ?? 0));
}

export function resumeTips(text: string) {
  const tips: string[] = [];
  if (!/\b(projects?|portfolio|github|case study)\b/i.test(text)) tips.push('Add a project or portfolio link that demonstrates one target skill.');
  if (!/\b(built|designed|implemented|improved|developed|created|tested|reduced|shipped|led)\b/i.test(text)) tips.push('Begin a project bullet with your own contribution, such as “Implemented” or “Designed”.');
  if (!/\d+(?:\.\d+)?\s*(?:%|ms\b|users?\b|(?:unit |integration |automated )?tests?\b|requests?\b|records?\b|seconds?\b)/i.test(text)) tips.push('Include one verifiable outcome, such as the number of tests or a measured change in latency.');
  return tips;
}

export function roadmap(plan: Plan, pythonTopic?: string) {
  const { gaps, found } = match(plan.skills,plan.requirements);
  const focus = [...gaps, ...found];
  const steps = [
    (s: string) => catalog[s][0],
    (s: string) => 'Explain one trade-off in your ' + s + ' example. Compare it with another approach.',
    (s: string) => 'Test your ' + s + ' example against an unusual input or user need. Record the result.',
    (s: string) => 'Rebuild the core of your ' + s + ' example from memory. Check it against your notes.',
    (s: string) => 'Record a two-minute walkthrough of your ' + s + ' work. Identify one improvement.',
  ];
  const days = Array.from({length: plan.days - 4}, (_, i) => {
    const skill = focus[i % focus.length];
    const cycle = Math.floor(i / focus.length);
    const task = steps[cycle % steps.length](skill);
    const extra = skill === 'Python' && cycle === 0 && pythonTopic ? ' Review ' + pythonTopic.toLowerCase() + ' in Adaptive practice.' : '';
    return {skill,task: (cycle >= steps.length ? 'Iteration ' + (1 + Math.floor(cycle / steps.length)) + ' · Use a new example. ' : '') + task + extra};
  });
  return [...days,
    { skill: 'Project', task: 'Combine ' + plan.requirements.slice(0,3).join(', ') + ' in one small portfolio example. Document the steps.' },
    { skill: 'Résumé', task: 'Write a truthful project bullet with your contribution, a technical decision and a measurable result.' },
    { skill: 'Mock interview', task: 'Answer all three interview questions and revise the weakest answer.' },
    { skill: 'Review', task: 'Repeat your project walkthrough without notes. Verify each claimed skill against your work.' },
  ];
}
