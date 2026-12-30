import type { Pool } from 'pg';
import { planSchema, type Plan } from '../placement';

export async function placementPlan(pool: Pool, learner: string, plan?: Plan) {
  if (plan) {
    const value = planSchema.parse(plan);
    await pool.query(
      `INSERT INTO devly_placement_plans (learner,plan) VALUES ($1,$2)
       ON CONFLICT (learner) DO UPDATE SET plan=EXCLUDED.plan, updated_at=clock_timestamp()`,
      [learner,JSON.stringify(value)]);
    return { plan: value };
  }
  const result = await pool.query('SELECT plan FROM devly_placement_plans WHERE learner=$1',[learner]);
  return { plan: result.rowCount ? planSchema.parse(result.rows[0].plan) : null };
}
