import { z } from 'zod';
import type { Kind } from './mentor';

export const roles = ['faculty', 'admin', 'student'] as const;
export type Role = typeof roles[number];
export const subjects = ['python', 'javascript', 'java', 'cpp', 'sql', 'dsa'] as const;
export type Subject = typeof subjects[number];
export const difficultyLevels = ['standard', 'intermediate', 'hard'] as const;
export type DifficultyLevel = typeof difficultyLevels[number];
export const proctorEventTypes = [
  'start', 'tab_switch', 'window_blur', 'fullscreen_exit',
  'copy_attempt', 'paste_attempt', 'context_menu', 'shortcut_blocked',
  'auto_submit', 'completed', 'disqualified',
] as const;
export type ProctorEventType = typeof proctorEventTypes[number];
export const topicFocusOptions = [
  'all', 'expressions', 'decisions', 'loops', 'lists',
  'strings', 'functions', 'dictionaries', 'error-handling',
] as const;
export type TopicFocus = typeof topicFocusOptions[number];

const name = z.string().trim().min(1).max(80).regex(/^[^\u0000-\u001f]+$/);
const uid = z.string().trim().min(1).max(128).regex(/^[a-zA-Z0-9._-]+$/);
const id = z.string().uuid();
const diffField = z.enum(difficultyLevels).default('standard');
const subjField = z.enum(subjects).default('python');
const focusField = z.enum(topicFocusOptions).default('all');
const passField = z.number().int().min(50).max(100).default(60);
const instrField = z.string().trim().max(240).default('');

export const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create'), title: name, instructor: uid }).strict(),
  z.object({ action: z.literal('rename'), classId: id, title: name }).strict(),
  z.object({ action: z.literal('delete_class'), classId: id }).strict(),
  z.object({ action: z.literal('rotate_invite'), classId: id }).strict(),
  z.object({ action: z.literal('transfer'), classId: id, instructor: uid }).strict(),
  z.object({ action: z.literal('join'), invite: z.string().trim().regex(/^[0-9a-f]{32}$/), alias: name }).strict(),
  z.object({ action: z.literal('leave'), classId: id }).strict(),
  z.object({ action: z.literal('remove_student'), classId: id, alias: name }).strict(),
  z.object({
    action: z.literal('publish'), classId: id, title: name,
    target: z.number().int().min(1).max(50), due: z.string().date(),
    difficulty: diffField.optional(),
    subject: subjField.optional(),
    topicFocus: focusField.optional(),
    minPassRate: passField.optional(),
    instructions: instrField.optional(),
  }).strict(),
  z.object({
    action: z.literal('update_assignment'), classId: id, assignment: id,
    title: name.optional(),
    target: z.number().int().min(1).max(50).optional(),
    due: z.string().date().optional(),
    difficulty: z.enum(difficultyLevels).optional(),
    subject: z.enum(subjects).optional(),
    topicFocus: z.enum(topicFocusOptions).optional(),
    minPassRate: z.number().int().min(50).max(100).optional(),
    instructions: z.string().trim().max(240).optional(),
  }).strict(),
  z.object({ action: z.literal('delete_assignment'), classId: id, assignment: id }).strict(),
  z.object({ action: z.literal('close'), classId: id, assignment: id, closed: z.boolean() }).strict(),
  z.object({
    action: z.literal('log_proctor_event'),
    classId: id,
    assignment: id.optional(),
    eventType: z.enum(proctorEventTypes),
    detail: z.string().trim().max(240).default(''),
    score: z.number().int().min(0).max(100).optional(),
    total: z.number().int().min(0).max(100).optional(),
    violations: z.number().int().min(0).max(50).default(0),
  }).strict(),
  z.object({ action: z.literal('clear_proctor_logs'), classId: id }).strict(),
]);

export type Action = z.infer<typeof actionSchema>;
export type Room = { id: string; title: string; manages: boolean; instructor?: string; invite?: string };
export type Assignment = {
  id: string; title: string; target: number; due: string; closed: boolean;
  subject: Subject; difficulty: DifficultyLevel; topicFocus: TopicFocus; minPassRate: number; instructions: string;
};
export type Student = {
  alias: string; diagnostic: number | null; final: number | null;
  practice: number; correct: number; last: string | null; progress: Record<string, number>;
};
export type ProctorEvent = {
  id: string;
  alias: string;
  assignmentId: string | null;
  assignmentTitle: string | null;
  eventType: ProctorEventType;
  detail: string;
  score: number | null;
  total: number | null;
  violations: number;
  recordedAt: string;
};
export type ProctorSummaryRow = {
  alias: string;
  attempts: number;
  bestScore: number | null;
  bestTotal: number | null;
  tabSwitches: number;
  fullscreenExits: number;
  windowBlurs: number;
  copyPasteAttempts: number;
  shortcutsBlocked: number;
  contextMenus: number;
  disqualifiedCount: number;
  totalFlags: number;
  lastEventAt: string;
};
export type Dashboard = {
  role: Role; demo: boolean; classes: Room[]; selected?: string;
  students: Student[]; assignments: Assignment[];
  topics: { topic: number; attempts: number; hits: number }[];
  mistakes: { kind: Kind; count: number }[];
  proctorEvents?: ProctorEvent[];
  proctorSummary?: ProctorSummaryRow[];
};

export function needsReview(s: Student) {
  return (s.practice >= 3 && s.correct / s.practice < 0.6) || (s.final !== null && s.final < 5);
}

export function assignmentStatus(a: Assignment, count: number, today: string) {
  if (count >= a.target) return 'Complete';
  if (a.closed) return 'Closed';
  return a.due < today ? 'Overdue' : 'In progress';
}

export function reportCsv(students: Student[], tasks: Assignment[]) {
  const cell = (value: unknown) => {
    const s = String(value ?? '');
    return '"' + (/^\s*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"','""') + '"';
  };
  const lines = [
    ['Student','Diagnostic /8','Practice correct','Practice attempts','Final /8','Last answer UTC','Review suggested',
      ...tasks.map(a => `${a.title} [${a.subject ?? 'python'} · ${a.difficulty ?? 'standard'} · target ${a.target}]`)],
    ...students.map(s => [s.alias,s.diagnostic,s.correct,s.practice,s.final,s.last,needsReview(s) ? 'Yes' : 'No',
      ...tasks.map(a => s.progress[a.id] ?? 0)]),
  ];
  return lines.map(line => line.map(cell).join(',')).join('\r\n');
}
