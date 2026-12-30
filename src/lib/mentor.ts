import { z } from 'zod';

export const kinds = ['bounds', 'name', 'type', 'division', 'syntax', 'recursion', 'other'] as const;
export type Kind = typeof kinds[number];
export type Case = { id: string; language: string; code: string; diagnostic: string };
export type Event = { id: string; kind: Kind; at: number };
export const logSchema = z.object({ id: z.string().uuid(), kind: z.enum(kinds) }).strict();
export const adviceSchema = z.object({
  hints: z.array(z.string().min(1).max(360)).length(3),
  alternative: z.string().min(1).max(450),
  test: z.string().min(1).max(300),
});
export type Advice = z.infer<typeof adviceSchema>;

type Lesson = {
  title: string; pattern: RegExp; hints: string[];
  question: string; options: string[]; answer: number; why: string;
};

export const lessons: Record<Kind, Lesson> = {
  bounds: {
    title: 'Index out of range',
    pattern: /IndexError|IndexOutOfBounds|out of (range|bounds)|invalid index|out_of_range/i,
    hints: [
      'Check the length of the collection at the moment you access it.',
      'Trace the first and last index used. In a zero-based list the length itself is outside the list.',
      'Stop before the length or iterate over the elements directly. Test an empty collection and a single element.',
    ],
    question: 'A zero-based list has four elements. Which is its last valid index?',
    options: ['4', '3', '5'], answer: 1, why: 'The four positions are 0, 1, 2 and 3.',
  },
  name: {
    title: 'Unknown variable or symbol',
    pattern: /NameError|ReferenceError|not defined|not declared|undeclared|cannot find symbol|unresolved reference/i,
    hints: [
      'Find the exact name in the diagnostic and compare it with its declaration.',
      'Check capitalisation, scope and whether the declaration ran before the failing line.',
      'Use one spelling consistently. Pass a needed local value into the function as a parameter.',
    ],
    question: 'Python defines total = 8. Which expression reads the same variable?',
    options: ['Total', 'TOTAL', 'total'], answer: 2, why: 'Python distinguishes uppercase and lowercase letters.',
  },
  type: {
    title: 'Incompatible types',
    pattern: /TypeError|ValueError|NumberFormatException|incompatible types|type mismatch|invalid operands|cannot convert|no matching function/i,
    hints: [
      'Identify the values on each side of the failing operation.',
      'Inspect their runtime types. Input that looks numeric may still be text.',
      'Choose whether you need arithmetic or text concatenation. Convert once at the input boundary and handle invalid values.',
    ],
    question: 'In Python, what does int("4") + 2 produce?',
    options: ['6', '"42"', 'A type error'], answer: 0, why: 'int converts the text to an integer before addition.',
  },
  division: {
    title: 'Division by zero',
    pattern: /ZeroDivisionError|division by zero|divide by zero|\/ by zero|modulo by zero/i,
    hints: [
      'Find the divisor in each division or remainder operation.',
      'Trace how it changes for empty input, equal values or a counter that never increments.',
      'Handle a zero divisor before evaluating the expression. Choose an explicit empty-input result or message.',
    ],
    question: 'An average divides the total by the number of samples. Which input needs a separate case?',
    options: ['One negative sample', 'One zero sample', 'No samples'], answer: 2, why: 'No samples gives a count of zero. A zero total alone is safe.',
  },
  syntax: {
    title: 'Syntax or indentation',
    pattern: /SyntaxError|IndentationError|TabError|unexpected token|expected [‘'"]|expected .*before|missing .*semicolon|unclosed|unterminated|illegal start/i,
    hints: [
      'Start at the first reported line and inspect the line immediately above it.',
      'Match quotes and bracket pairs. Check the punctuation that introduces or ends a block.',
      'Reduce the block to a single statement. Restore one line at a time while keeping indentation consistent.',
    ],
    question: 'Which line opens a conditional block in Python?',
    options: ['if ready', 'if ready:', 'if (ready) {'], answer: 1, why: 'The colon introduces the indented Python block.',
  },
  recursion: {
    title: 'Recursion depth',
    pattern: /RecursionError|maximum call stack|stack overflow|StackOverflowError|too much recursion/i,
    hints: [
      'Find the condition that ends the recursive calls.',
      'Trace three consecutive arguments. Does each call move closer to the stopping condition?',
      'Check the base case before calling again. If valid inputs still go too deep, consider an iterative solution.',
    ],
    question: 'For a positive integer n, which call moves toward the base case n = 0?',
    options: ['f(n - 1)', 'f(n + 1)', 'f(n)'], answer: 0, why: 'Subtracting one decreases the remaining distance to zero.',
  },
  other: {
    title: 'Investigate the failure',
    pattern: /$^/,
    hints: [
      'Write the expected result and the first place the actual result differs.',
      'Reduce the input to the smallest failing example. Trace the values at the first mismatch.',
      'Change one assumption and retry the same example. Keep a passing case to check for regressions.',
    ],
    question: 'What helps isolate the cause of an unexpected result?',
    options: ['Change several lines at once', 'Remove all checks', 'Reproduce it with the smallest failing input'],
    answer: 2, why: 'A small repeatable case makes it easier to test one change at a time.',
  },
};

export function classify(diagnostic: string): Kind {
  // Prefer the final exception over a preceding traceback or note.
  for (const line of diagnostic.trim().split('\n').reverse()) {
    const match = kinds.find(k => k !== 'other' && lessons[k].pattern.test(line));
    if (match) return match;
  }
  return 'other';
}

export function addEvent(events: Event[], entry: Event) {
  return events.some(e => e.id === entry.id) ? events : [entry, ...events].slice(0, 30);
}

export function frequencies(events: Event[]) {
  return kinds.map(kind => ({ kind, count: events.filter(e => e.kind === kind).length }))
    .filter(r => r.count).sort((a,b) => b.count - a.count);
}

export const examples = [
  { language: 'python', code: 'prices = [12, 18, 24]\nprint(prices[len(prices)])', diagnostic: 'IndexError: list index out of range' },
  { language: 'javascript', code: 'const total = 15;\nconsole.log(Total);', diagnostic: 'ReferenceError: Total is not defined' },
  { language: 'python', code: 'age = "18"\nprint(age + 1)', diagnostic: 'TypeError: can only concatenate str (not "int") to str' },
  { language: 'java', code: 'int count = 0;\nSystem.out.println(10 / count);', diagnostic: 'java.lang.ArithmeticException: / by zero' },
  { language: 'python', code: 'if True\n    print("Ready")', diagnostic: 'SyntaxError: expected colon' },
  { language: 'python', code: 'def down(n):\n    return down(n - 1)\n\ndown(5)', diagnostic: 'RecursionError: maximum recursion depth exceeded' },
];
