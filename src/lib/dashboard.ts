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
