import { feedbackSchema, prompts, requestSchema } from '../interview';

export async function interviewFeedback(req: Request, generate: (prompt: string) => Promise<unknown>) {
  const parsed = requestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response(null, {status:400});
  const { role, focus, answers } = parsed.data;
  try {
    const responses = prompts(role,focus).map((question,i) => ({ question:question.text, answer:answers[i] }));
    const feedback = await generate(JSON.stringify({role,responses}));
    return Response.json(feedbackSchema.parse(feedback),{headers:{'Cache-Control':'no-store'}});
  } catch { return new Response(null, {status:503}); }
}
