import { formatDate } from './dates';
import { monthsOf, type Dashboard, type Lift, type Month } from './dashboard';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const SVG = 'http://www.w3.org/2000/svg';

function make<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
  const el = document.createElement(tag);
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

const clamp = (value: number, last: number) => Math.max(0, Math.min(last, value));

/** A list that scrolls one item per step. Reports where it is, and moves to an item. */
function scroller(el: HTMLElement, axis: 'x' | 'y', step: number, onMove: (at: number) => void) {
  const at = () => (axis === 'y' ? el.scrollTop : el.scrollLeft) / step;
  let queued = 0;
  let moved = 0;
  el.addEventListener(
    'scroll',
    () => {
      moved = performance.now();
      queued ||= requestAnimationFrame(() => {
        queued = 0;
        onMove(at());
      });
    },
    { passive: true },
  );
  const go = (index: number, smooth = true) =>
    el.scrollTo({ [axis === 'y' ? 'top' : 'left']: index * step, behavior: smooth && !calm.matches ? 'smooth' : 'instant' });
  el.addEventListener('keydown', (event) => {
    const last = el.children.length - 1;
    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    const to = by ? Math.round(at()) + by : event.key === 'Home' ? 0 : event.key === 'End' ? last : null;
    if (to === null) return;
    event.preventDefault();
    go(clamp(to, last));
  });
  return { at, go, still: () => performance.now() - moved > 400 };
}

/** Starts a few items away and rolls to `end`, so it's clear that the list turns. */
function rollIn(list: ReturnType<typeof scroller>, start: number, end: number, wait: number, draw: (at: number) => void) {
  const from = calm.matches ? end : start;
  list.go(from, false);
  draw(from);
  if (from !== end) {
    setTimeout(() => {
      if (Math.abs(list.at() - from) < 0.05) list.go(end);
    }, wait);
  }
}

const amount = ({ added, unit }: Lift, value: number) => `${added ? '+' : ''}${value} ${unit}`;

function liftWheel(root: HTMLElement) {
  const STEP = 44;
  const TURN = (21 * Math.PI) / 180;
  const RADIUS = STEP / TURN;
  const wheel = root.querySelector<HTMLElement>('.wheel')!;
  const teeth = root.querySelector<SVGPathElement>('.teeth .edge')!;
  const num = root.querySelector<HTMLElement>('.num')!;
  const plus = root.querySelector<HTMLElement>('.plus')!;
  const part = root.querySelector<HTMLElement>('.part')!;
  const unit = root.querySelector<HTMLElement>('.unit')!;
  const how = root.querySelector<HTMLElement>('.how')!;
  const from = root.querySelector<HTMLElement>('.from')!;
  const said = root.querySelector<HTMLElement>('.said')!;
  const digits = [...root.querySelectorAll<HTMLElement>('.digit')];
  for (const digit of digits) {
    const reel = make('span');
    reel.append(...Array.from({ length: 10 }, (_, n) => make('i', String(n))));
    digit.append(reel);
  }

  let lifts: Lift[] = [];
  let names: HTMLElement[] = [];
  let current = -1;
  let saying = 0;

  function pick(index: number) {
    if (index === current) return;
    const first = current < 0;
    current = index;
    const lift = lifts[index];
    const whole = String(Math.floor(lift.best)).padStart(digits.length, ' ');
    digits.forEach((digit, i) => {
      digit.classList.toggle('off', whole[i] === ' ');
      if (whole[i] !== ' ') (digit.firstElementChild as HTMLElement).style.setProperty('--n', whole[i]);
    });
    plus.classList.toggle('on', lift.added);
    num.classList.toggle('long', lift.best % 1 > 0);
    part.textContent = String(Number((lift.best % 1).toFixed(2))).slice(1);
    unit.textContent = lift.unit;
    const day = formatDate(new Date(`${lift.date}T00:00:00Z`));
    how.textContent = lift.reps ? `${lift.reps} ${lift.reps === 1 ? 'rep' : 'reps'}, ${day}` : `Bodyweight, ${day}`;
    from.textContent = lift.first ? `Up from ${amount(lift, lift.first)}` : '\u00a0';
    [...wheel.children].forEach((option, i) => option.setAttribute('aria-selected', String(i === index)));
    wheel.setAttribute('aria-activedescendant', `lift-${index}`);
    clearTimeout(saying);
    saying = window.setTimeout(() => (said.textContent = `${lift.name}: ${amount(lift, lift.best)}`), first ? 0 : 500);
    if (!first) {
      root.classList.remove('tick');
      void root.offsetWidth;
      root.classList.add('tick');
    }
  }

  function draw(at: number) {
    names.forEach((name, i) => {
      const off = i - at;
      if (Math.abs(off) > 4.2) {
        name.style.opacity = '0';
        return;
      }
      const angle = off * TURN;
      const depth = Math.cos(angle);
      const y = RADIUS * Math.sin(angle) - off * STEP;
      name.style.transform = `perspective(520px) translate3d(0, ${y.toFixed(2)}px, ${(RADIUS * (depth - 1)).toFixed(2)}px) rotateX(${-angle.toFixed(4)}rad)`;
      const fade = off * off < 0.02 ? 1 : Math.max(0.16, 1 - Math.abs(off) * 0.62) * Math.min(1, depth * 2);
      name.style.opacity = Math.max(0, fade).toFixed(3);
    });
    let edge = '';
    for (let tooth = Math.ceil((at - 3.9) * 4); tooth <= Math.floor((at + 3.9) * 4); tooth++) {
      const angle = (tooth / 4 - at) * TURN;
      const y = 106 + RADIUS * Math.sin(angle);
      if (y < 6 || y > 206) continue;
      edge += `M22 ${y.toFixed(1)}h${(-(tooth % 4 ? 6 : 12) * Math.cos(angle)).toFixed(1)}`;
    }
    teeth.setAttribute('d', edge);
    pick(clamp(Math.round(at), lifts.length - 1));
  }

  const list = scroller(wheel, 'y', STEP, draw);

  function fill(next: Lift[]) {
    lifts = next;
    names = lifts.map((lift) => make('span', lift.name));
    wheel.replaceChildren(
      ...names.map((name, i) => {
        const option = make('li');
        option.id = `lift-${i}`;
        option.setAttribute('role', 'option');
        option.addEventListener('click', () => list.go(i));
        option.append(name);
        return option;
      }),
    );
  }

  return {
    still: list.still,
    open(next: Lift[]) {
      fill(next);
      const last = lifts.length - 1;
      rollIn(list, Math.min(5, last), Math.min(2, last), 350, draw);
    },
    update(next: Lift[]) {
      const name = lifts[current]?.name;
      fill(next);
      const same = lifts.findIndex((lift) => lift.name === name);
      const at = same < 0 ? clamp(current, lifts.length - 1) : same;
      current = -1;
      list.go(at, false);
      draw(at);
    },
  };
}

/** One mark per day, taller on the days with a workout. */
function ruler(month: Month, width: number) {
  const trained = new Set(month.workouts.map((workout) => workout.day));
  let rest = '';
  let done = '';
  for (let day = 1; day <= month.days; day++) {
    const x = (((day - 0.5) * width) / month.days).toFixed(1);
    if (trained.has(day)) done += `M${x} 18V2`;
    else rest += `M${x} 18v-5`;
  }
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} 18`);
  svg.setAttribute('aria-hidden', 'true');
  for (const [d, name] of [[rest, 'rest'], [done, 'done']]) {
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', d);
    path.setAttribute('class', name);
    svg.append(path);
  }
  return svg;
}

function monthStrip(root: HTMLElement) {
  const WIDTH = 168;
  const strip = root.querySelector<HTMLElement>('.strip')!;
  const toggle = root.querySelector<HTMLButtonElement>('.toggle')!;
  const count = root.querySelector<HTMLElement>('.count')!;
  const list = root.querySelector<HTMLElement>('.list')!;
  const rows = root.querySelector<HTMLElement>('.list ul')!;

  let months: Month[] = [];
  let names: HTMLElement[] = [];
  let current = -1;
  let listed = -1;
  let open = false;
  let settling = 0;

  /** While the list is open it follows the strip, once the strip has come to rest. */
  function show() {
    if (!open || listed === current) return;
    listed = current;
    const { workouts } = months[current];
    rows.replaceChildren(
      ...workouts.map((workout, i) => {
        const row = make('li');
        row.style.setProperty('--i', String(i));
        const day = make('time', String(workout.day));
        day.dateTime = workout.date;
        row.append(day, make('span', workout.focus));
        return row;
      }),
    );
    list.classList.toggle('show', workouts.length > 0);
  }

  function setOpen(next: boolean) {
    open = next;
    toggle.setAttribute('aria-expanded', String(open));
    listed = -1;
    if (open) show();
    else list.classList.remove('show');
  }

  function draw(at: number) {
    names.forEach((name, i) => {
      const off = i - at;
      if (Math.abs(off) > 2.6) return;
      const far = Math.min(1, Math.abs(off));
      name.style.transform = `translate3d(${(-off * 14).toFixed(1)}px, 0, 0) scale(${(1 - 0.3 * far).toFixed(3)})`;
      name.style.opacity = (1 - 0.68 * far).toFixed(3);
    });
    const index = clamp(Math.round(at), months.length - 1);
    if (index !== current) {
      strip.children[current]?.classList.remove('on');
      strip.children[index].classList.add('on');
      current = index;
      const total = months[index].workouts.length;
      count.textContent = total ? `${total} ${total === 1 ? 'workout' : 'workouts'}` : 'Nothing logged';
      toggle.disabled = total === 0;
    }
    clearTimeout(settling);
    settling = window.setTimeout(show, 140);
  }

  const scroll = scroller(strip, 'x', WIDTH, draw);

  function tap(index: number) {
    const any = months[index].workouts.length > 0;
    if (index === current) {
      if (any) setOpen(!open);
      return;
    }
    // The list opens when the strip arrives, so it never shows the month being left.
    if (any && !open) {
      open = true;
      toggle.setAttribute('aria-expanded', 'true');
    }
    scroll.go(index);
  }

  function fill(next: Month[]) {
    months = next;
    names = [];
    strip.replaceChildren(
      ...months.map((month, i) => {
        const item = make('div', '', 'month');
        const name = make('span');
        name.append(make('b', month.name), make('small', String(month.year)));
        names.push(name);
        item.append(name, ruler(month, WIDTH));
        item.addEventListener('click', () => tap(i));
        return item;
      }),
    );
  }

  toggle.addEventListener('click', () => setOpen(!open));
  strip.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    tap(current);
  });

  return {
    still: scroll.still,
    open(next: Month[]) {
      fill(next);
      const last = months.length - 1;
      rollIn(scroll, Math.max(0, last - 2), last, 500, draw);
    },
    update(next: Month[]) {
      const key = months[current]?.key;
      const newest = current === months.length - 1;
      fill(next);
      const same = months.findIndex((month) => month.key === key);
      const at = newest || same < 0 ? months.length - 1 : same;
      current = -1;
      listed = -1;
      scroll.go(at, false);
      draw(at);
    },
  };
}

/** Shows `saved` at once, then what `latest` brings, once neither list is moving. */
export function startDashboard(root: HTMLElement, saved: Dashboard, latest: Promise<Dashboard | null>) {
  const wheel = liftWheel(root.querySelector<HTMLElement>('.lifts')!);
  const strip = monthStrip(root.querySelector<HTMLElement>('.months')!);
  wheel.open(saved.lifts);
  strip.open(monthsOf(saved.workouts));
  const introEnds = performance.now() + (calm.matches ? 0 : 1500);

  latest.then((data) => {
    if (!data || JSON.stringify(data) === JSON.stringify({ lifts: saved.lifts, workouts: saved.workouts })) return;
    const apply = () => {
      if (performance.now() < introEnds || !wheel.still() || !strip.still()) {
        setTimeout(apply, 200);
        return;
      }
      wheel.update(data.lifts);
      strip.update(monthsOf(data.workouts));
    };
    apply();
  });
}
