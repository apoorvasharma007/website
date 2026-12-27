/**
 * Reads the Personal Records page's numbers from the traininglogs database while the site builds. Nothing
 * here reaches a browser. The login is `website_reader` (scripts/website-reader.sql): it can read two views
 * and nothing else. Its password is a build secret on Cloudflare, for production builds only.
 */
import postgres from 'postgres';
import { toRecords, type RecordRow, type Records, type Workout } from './personal-records';

const project = 'rjmkdhmvmbbpkmjrqrdc';
// Supabase's shared poolers for the project's region. The other one answers that it doesn't know the project.
const hosts = ['aws-1-ap-southeast-1.pooler.supabase.com', 'aws-0-ap-southeast-1.pooler.supabase.com'];

/** The best set of every exercise: heaviest, then most reps, then earliest. A bodyweight exercise goes by reps. */
const bestSets = `
  with done as (
    select exercise, equipment = 'bodyweight' as bodyweight, date, coalesce(weight_kg, 0) as kg, reps
    from website.sets
    where reps > 0
      -- Two copies of that day's bench press, pasted under the wrong exercises in the original note.
      and (exercise, date) not in (
        ('Shoulder Press (Dumbbell, Seated)', date '2025-10-17'),
        ('Flye (Dumbbell)', date '2025-10-17')
      )
  )
  select distinct on (exercise)
    exercise, kg::float8 as kg, reps::int as reps, to_char(date, 'YYYY-MM-DD') as date,
    (select count(distinct d.date)::int from done d where d.exercise = done.exercise) as days
  from done
  order by exercise, (bodyweight and kg > 0), kg desc, reps desc, date`;

const sessions = `select to_char(date, 'YYYY-MM-DD') as date, coalesce(focus, '') as focus from website.sessions order by date`;

export async function readDatabase(password: string, at: { host: string; port?: number; user?: string; database?: string }): Promise<Records> {
  const sql = postgres({
    host: at.host,
    port: at.port ?? 5432,
    user: at.user ?? `website_reader.${project}`,
    database: at.database ?? 'postgres',
    password,
    ssl: at.host === '127.0.0.1' ? false : 'require',
    max: 1,
    prepare: false,
    connect_timeout: 10,
    onnotice: () => {},
  });
  try {
    const rows = await sql.unsafe<RecordRow[]>(bestSets);
    const workouts = await sql.unsafe<Workout[]>(sessions);
    return toRecords([...rows], workouts.map(({ date, focus }) => ({ date, focus })));
  } finally {
    await sql.end({ timeout: 2 });
  }
}

/** Tries each pooler. The error it ends with carries a code, never the password or the address. */
export async function readTraining(password: string): Promise<Records> {
  const codes: string[] = [];
  for (const host of hosts) {
    try {
      return await readDatabase(password, { host });
    } catch (error) {
      codes.push(String((error as { code?: unknown }).code ?? 'unknown'));
    }
  }
  throw new Error(codes.join(', '));
}
