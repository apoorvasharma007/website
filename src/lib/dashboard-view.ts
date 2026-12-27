import {
  countOf,
  liftStep,
  monthsOf,
  monthStep,
  onDrum,
  onStrip,
  opensOn,
  recordOf,
  rulerOf,
  teethAt,
  type Dashboard,
  type Lift,
  type Month,
} from './dashboard';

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

function liftWheel(root: HTMLElement) {
  const wheel = root.querySelector<HTMLElement>('.wheel')!;
  const teeth = root.querySelector<SVGPathElement>('.teeth .edge')!;
  const num = root.querySelector<HTMLElement>('.num')!;
  const plus = root.querySelector<HTMLElement>('.plus')!;
  const part = root.querySelector<HTMLElement>('.part')!;
  const unit = root.querySelector<HTMLElement>('.unit')!;
  const how = root.querySelector<HTMLElement>('.how')!;
  const first = root.querySelector<HTMLElement>('.first')!;
  const said = root.querySelector<HTMLElement>('.said')!;
  const digits = [...root.querySelectorAll<HTMLElement>('.digit')];

  let lifts: Lift[] = [];
  let names: HTMLElement[] = [];
  let current = -1;
  let saying = 0;

  function pick(index: number) {
    if (index === current) return;
    const opening = current < 0;
    current = index;
    const lift = lifts[index];
    const record = recordOf(lift);
    digits.forEach((digit, i) => {
      const n = record.digits[i];
      digit.classList.toggle('off', n === ' ');
      if (n !== ' ') digit.style.setProperty('--n', n);
    });
    plus.classList.toggle('on', lift.added);
    num.classList.toggle('long', record.part !== '');
    part.textContent = record.part;
    unit.textContent = lift.unit;
    how.textContent = record.how;
    first.textContent = record.first;
    [...wheel.children].forEach((option, i) => option.setAttribute('aria-selected', String(i === index)));
    wheel.setAttribute('aria-activedescendant', `lift-${index}`);
    clearTimeout(saying);
    saying = window.setTimeout(() => (said.textContent = record.said), opening ? 0 : 500);
    if (!opening) {
      root.classList.remove('tick');
      void root.offsetWidth;
      root.classList.add('tick');
    }
  }

  function draw(at: number) {
    names.forEach((name, i) => Object.assign(name.style, onDrum(i - at)));
    teeth.setAttribute('d', teethAt(at));
    pick(clamp(Math.round(at), lifts.length - 1));
  }

  const list = scroller(wheel, 'y', liftStep, draw);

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
      list.go(opensOn(lifts), false);
      draw(opensOn(lifts));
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

function ruler(month: Month) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `0 0 ${monthStep} 18`);
  svg.setAttribute('aria-hidden', 'true');
  for (const [name, d] of Object.entries(rulerOf(month))) {
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', d);
    path.setAttribute('class', name);
    svg.append(path);
  }
  return svg;
}

function monthStrip(root: HTMLElement) {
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
    names.forEach((name, i) => Object.assign(name.style, onStrip(i - at)));
    const index = clamp(Math.round(at), months.length - 1);
    if (index !== current) {
      strip.children[current]?.classList.remove('on');
      strip.children[index].classList.add('on');
      current = index;
      count.textContent = countOf(months[index]);
      toggle.disabled = months[index].workouts.length === 0;
    }
    clearTimeout(settling);
    settling = window.setTimeout(show, 140);
  }

  const scroll = scroller(strip, 'x', monthStep, draw);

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
        item.append(name, ruler(month));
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
      scroll.go(months.length - 1, false);
      draw(months.length - 1);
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

  latest.then((data) => {
    if (!data || JSON.stringify(data) === JSON.stringify({ lifts: saved.lifts, workouts: saved.workouts })) return;
    const apply = () => {
      if (!wheel.still() || !strip.still()) {
        setTimeout(apply, 200);
        return;
      }
      wheel.update(data.lifts);
      strip.update(monthsOf(data.workouts));
    };
    apply();
  });
}
