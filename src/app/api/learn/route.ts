import { z } from 'zod';
import type { Question } from '@/lib/learning';

import { bank } from '../../../lib/server/python-bank';

const requestSchema = z.object({
  topic: z.number().int().min(0).max(bank.length - 1),
  item: z.number().int().min(0).max(6),
  answer: z.number().int().min(0).max(2).optional(),
}).strict();

export async function POST(request: Request) {
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Invalid selection' }, { status: 400 });
  const { topic, item, answer } = parsed.data;
  const { key, explanation, ...question } = bank[topic][item];
  if (answer === undefined) return Response.json(question satisfies Question);
  return Response.json({ correct: key === answer, explanation });
}
