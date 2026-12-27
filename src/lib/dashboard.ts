import { formatDate } from './dates';

/** What traininglogs hands out for the Fitness dashboard, and nothing more: see `/public/dashboard` there. */
export interface Lift {
  name: string;
  best: number;
  unit: 'kg' | 'reps';
  /** Reps done at the best weight. Null for a lift counted in reps. */
  reps: number | null;
  date: string;
  /** The best on the first day the lift was logged. Null until it has been beaten. */
  first: number | null;
  /** The weight was added on top of bodyweight. */
  added: boolean;
}

export interface Workout {
  date: string;
  focus: string;
}

export interface Dashboard {
  lifts: Lift[];
  workouts: Workout[];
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
const isCount = (value: unknown): value is number =>
  typeof value === 'number' && value > 0 && value < 1000;

const isLift = (value: Partial<Lift> | null): value is Lift =>
  !!value &&
  typeof value.name === 'string' &&
  isCount(value.best) &&
  (value.unit === 'kg' || value.unit === 'reps') &&
  (value.reps === null || isCount(value.reps)) &&
  isDay(value.date) &&
  (value.first === null || isCount(value.first)) &&
  typeof value.added === 'boolean';

const isWorkout = (value: Partial<Workout> | null): value is Workout =>
  !!value && isDay(value.date) && typeof value.focus === 'string';

/** The answer from the app if it is whole and usable, otherwise null, and the saved numbers stay. */
export function readDashboard(value: unknown): Dashboard | null {
  const data = value as Partial<Dashboard> | null;
  if (!Array.isArray(data?.lifts) || !Array.isArray(data.workouts)) return null;
  const { lifts, workouts } = data;
  return lifts.length > 0 && workouts.length > 0 && lifts.every(isLift) && workouts.every(isWorkout)
    ? { lifts, workouts }
    : null;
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

const amount = ({ added, unit }: Lift, value: number) => `${added ? '+' : ''}${value} ${unit}`;

/** What stands beside the wheel for one lift. `digits` is the whole part, padded to three places. */
export function recordOf(lift: Lift) {
  const day = formatDate(new Date(`${lift.date}T00:00:00Z`));
  return {
    digits: [...String(Math.floor(lift.best)).padStart(3, ' ')],
    part: String(Number((lift.best % 1).toFixed(2))).slice(1),
    how: lift.reps ? `${lift.reps} ${lift.reps === 1 ? 'rep' : 'reps'}, ${day}` : `Bodyweight, ${day}`,
    first: lift.first ? `First logged: ${amount(lift, lift.first)}` : '\u00a0',
    said: `${lift.name} personal record: ${amount(lift, lift.best)}`,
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
