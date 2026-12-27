import { formatDate } from './dates';

/** What the Personal Records page holds, and all it holds: src/lib/training-db.ts reads it when the site builds. */
export interface Lift {
  name: string;
  /** What sets it apart from others with the same name: `Cable, wide grip`. Can be empty. */
  detail: string;
  best: number;
  unit: 'kg' | 'reps';
  /** Reps done at the best weight. Null for a lift counted in reps. */
  reps: number | null;
  date: string;
  /** The weight was added on top of bodyweight. */
  added: boolean;
}

export interface Workout {
  date: string;
  focus: string;
}

export interface Records {
  lifts: Lift[];
  workouts: Workout[];
}

/** One exercise's best set, as the database query returns it. `days` is how many days it was trained. */
export interface RecordRow {
  exercise: string;
  kg: number;
  reps: number;
  date: string;
  days: number;
}

export interface Month {
  /** `2026-10` */
  key: string;
  name: string;
  year: number;
  days: number;
  /** Newest first. */
  workouts: { day: number; date: string; focus: string }[];
}

const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const isDay = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(value);
const isCount = (value: unknown): value is number => typeof value === 'number' && value > 0 && value < 1000;

const isLift = (value: Partial<Lift> | null): value is Lift =>
  !!value &&
  typeof value.name === 'string' &&
  typeof value.detail === 'string' &&
  isCount(value.best) &&
  (value.unit === 'kg' || value.unit === 'reps') &&
  (value.reps === null || isCount(value.reps)) &&
  isDay(value.date) &&
  typeof value.added === 'boolean';

const isWorkout = (value: Partial<Workout> | null): value is Workout =>
  !!value && isDay(value.date) && typeof value.focus === 'string';

/** The records if they are whole and usable, otherwise null. */
export function checkRecords(value: unknown): Records | null {
  const data = value as Partial<Records> | null;
  if (!Array.isArray(data?.lifts) || !Array.isArray(data.workouts)) return null;
  const { lifts, workouts } = data;
  return lifts.length > 0 && workouts.length > 0 && lifts.every(isLift) && workouts.every(isWorkout)
    ? { lifts, workouts }
    : null;
}

/** The lifts that lead the wheel, in this order. Every other exercise follows, the most trained first. */
const leading = [
  'Pull-up (Weighted)',
  'Squat (Barbell)',
  'Deadlift (Barbell)',
  'Bench Press (Barbell)',
  'Overhead Press (Barbell)',
  'Chin-up (Weighted)',
  'Pull-up (Bodyweight)',
  'Romanian Deadlift (Barbell)',
  'Pendlay Row (Barbell, Deficit)',
  'Leg Press (Machine)',
];

/** `EZ Bar` becomes `EZ bar`: only the first word and words in capitals keep theirs. */
const sentence = (text: string) =>
  text
    .split(' ')
    .map((word, i) => (i === 0 || /^[A-Z]{2,}\b/.test(word) ? word : word.toLowerCase()))
    .join(' ');

/** Splits the app's `Row (Cable, Wide Grip)` into a name for the wheel and a detail to show beside it. */
export function labelsOf(exercise: string) {
  const [, name, detail = ''] = exercise.match(/^(.*?)\s*(?:\((.*)\))?$/)!;
  return detail === 'Weighted'
    ? { name: `Weighted ${name.toLowerCase()}`, detail: '' }
    : { name: sentence(name), detail: sentence(detail) };
}

export function toRecords(rows: RecordRow[], workouts: Workout[]): Records {
  const place = ({ exercise }: RecordRow) => (leading.includes(exercise) ? leading.indexOf(exercise) : leading.length);
  const lifts = [...rows]
    .sort((a, b) => place(a) - place(b) || b.days - a.days || a.exercise.localeCompare(b.exercise))
    .map(({ exercise, kg, reps, date }): Lift => ({
      ...labelsOf(exercise),
      best: kg > 0 ? kg : reps,
      unit: kg > 0 ? 'kg' : 'reps',
      reps: kg > 0 ? reps : null,
      date,
      added: kg > 0 && /\((Weighted|Bodyweight)/.test(exercise),
    }));
  return { lifts, workouts };
}

/** What the page last published, taken from its own HTML. */
export function recordsIn(html: string): Records | null {
  const json = html.match(/<script type="application\/json" id="records">(.*?)<\/script>/s)?.[1];
  try {
    return json ? checkRecords(JSON.parse(json)) : null;
  } catch {
    return null;
  }
}

export interface Sources {
  /** Null when this build has no password, as in every preview and test. */
  database: (() => Promise<Records>) | null;
  published: () => Promise<string>;
  saved: Records;
  log: (line: string) => void;
}

/** The newest numbers this build can get. It never fails: the site matters more than a fresh number. */
export async function latestRecords({ database, published, saved, log }: Sources): Promise<Records> {
  if (!database) {
    log('No database password in this build, so the page shows the numbers saved in the repo.');
    return saved;
  }
  try {
    const records = checkRecords(await database());
    if (!records) throw new Error('the answer was empty or unusable');
    log(`Fresh from the database: ${records.lifts.length} records, ${records.workouts.length} workouts.`);
    return records;
  } catch (error) {
    log(`WARNING: COULD NOT READ THE DATABASE (${(error as Error).message}). The numbers are not fresh.`);
  }
  const last = recordsIn(await published().catch(() => ''));
  log(last ? 'Keeping the numbers that are live on the site now.' : 'Using the numbers saved in the repo.');
  return last ?? saved;
}


/** Every month from the first workout to the newest, months without one included. */
export function monthsOf(workouts: Workout[]): Month[] {
  const byMonth = new Map<string, Month['workouts']>();
  for (const { date, focus } of [...workouts].sort((a, b) => b.date.localeCompare(a.date))) {
    const key = date.slice(0, 7);
    byMonth.set(key, [...(byMonth.get(key) ?? []), { day: Number(date.slice(8)), date, focus }]);
  }
  const keys = [...byMonth.keys()].sort();
  const months: Month[] = [];
  let [year, month] = keys[0].split('-').map(Number);
  for (let key = keys[0]; key <= keys[keys.length - 1]; ) {
    months.push({
      key,
      name: monthNames[month - 1],
      year,
      days: new Date(Date.UTC(year, month, 0)).getUTCDate(),
      workouts: byMonth.get(key) ?? [],
    });
    [year, month] = month === 12 ? [year + 1, 1] : [year, month + 1];
    key = `${year}-${String(month).padStart(2, '0')}`;
  }
  return months;
}

/** The lift in the middle when the page opens. The third, so there are names above and below it. */
export const opensOn = (lifts: Lift[]) => Math.min(2, lifts.length - 1);

/** Sizes the page and its styles share, in px. */
export const liftStep = 44;
export const monthStep = 168;

/** What stands beside the wheel for one lift. `digits` is the whole part, padded to three places. */
export function recordOf(lift: Lift) {
  const day = formatDate(new Date(`${lift.date}T00:00:00Z`));
  return {
    digits: [...String(Math.floor(lift.best)).padStart(3, ' ')],
    part: String(Number((lift.best % 1).toFixed(2))).slice(1),
    how: lift.reps ? `${lift.reps} ${lift.reps === 1 ? 'rep' : 'reps'}, ${day}` : day,
    detail: lift.detail,
    said: `${lift.name}${lift.detail && `, ${lift.detail}`}: ${lift.added ? '+' : ''}${lift.best} ${lift.unit}`,
  };
}

const turn = (21 * Math.PI) / 180;
const radius = liftStep / turn;

/** Where a name sits on the drum, `off` steps from the middle. */
export function onDrum(off: number) {
  if (Math.abs(off) > 4.2) return { transform: 'none', opacity: '0' };
  const angle = off * turn;
  const depth = Math.cos(angle);
  const y = radius * Math.sin(angle) - off * liftStep;
  const fade = off * off < 0.02 ? 1 : Math.max(0.16, 1 - Math.abs(off) * 0.62) * Math.min(1, depth * 2);
  return {
    transform: `perspective(520px) translate3d(0, ${y.toFixed(2)}px, ${(radius * (depth - 1)).toFixed(2)}px) rotateX(${(-angle).toFixed(4)}rad)`,
    opacity: Math.max(0, fade).toFixed(3),
  };
}

/** The drum's toothed edge when it stands at `at`. */
export function teethAt(at: number) {
  let edge = '';
  for (let tooth = Math.ceil((at - 3.9) * 4); tooth <= Math.floor((at + 3.9) * 4); tooth++) {
    const angle = (tooth / 4 - at) * turn;
    const y = 106 + radius * Math.sin(angle);
    if (y < 6 || y > 206) continue;
    edge += `M22 ${y.toFixed(1)}h${(-(tooth % 4 ? 6 : 12) * Math.cos(angle)).toFixed(1)}`;
  }
  return edge;
}

/** How a month's name looks `off` steps from the middle of the strip. */
export function onStrip(off: number) {
  const far = Math.min(1, Math.abs(off));
  return {
    transform: `translate3d(${(-off * 14).toFixed(1)}px, 0, 0) scale(${(1 - 0.3 * far).toFixed(3)})`,
    opacity: (1 - 0.68 * far).toFixed(3),
  };
}

/** One mark per day, taller on the days with a workout. */
export function rulerOf(month: Month) {
  const trained = new Set(month.workouts.map((workout) => workout.day));
  let rest = '';
  let done = '';
  for (let day = 1; day <= month.days; day++) {
    const x = (((day - 0.5) * monthStep) / month.days).toFixed(1);
    if (trained.has(day)) done += `M${x} 18V2`;
    else rest += `M${x} 18v-5`;
  }
  return { rest, done };
}

export const countOf = ({ workouts: { length } }: Month) =>
  length ? `${length} ${length === 1 ? 'workout' : 'workouts'}` : 'Nothing logged';
