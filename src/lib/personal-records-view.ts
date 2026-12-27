import {
  countOf,
  liftStep,
  monthsOf,
  monthStep,
  onDrum,
  onStrip,
  opensOn,
  recordOf,
  teethAt,
  type Lift,
  type Month,
  type Records,
} from './personal-records';

const calm = matchMedia('(prefers-reduced-motion: reduce)');

const clamp = (value: number, last: number) => Math.max(0, Math.min(last, value));

/** A list that scrolls one item per step. Reports where it is, and moves to an item. */
function scroller(el: HTMLElement, axis: 'x' | 'y', step: number, onMove: (at: number) => void) {
  const at = () => (axis === 'y' ? el.scrollTop : el.scrollLeft) / step;
  let queued = 0;
  el.addEventListener(
    'scroll',
    () => {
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
  return go;
}

/** Which item of a list was tapped, or -1. */
const tapped = (list: HTMLElement, event: Event) =>
  [...list.children].findIndex((item) => item.contains(event.target as Node));

function liftWheel(root: HTMLElement, lifts: Lift[]) {
  const wheel = root.querySelector<HTMLElement>('.wheel')!;
  const names = [...wheel.querySelectorAll<HTMLElement>('span')];
  const teeth = root.querySelector<SVGPathElement>('.teeth .edge')!;
  const num = root.querySelector<HTMLElement>('.num')!;
  const digits = [...root.querySelectorAll<HTMLElement>('.digit')];
  const plus = root.querySelector<HTMLElement>('.plus')!;
  const part = root.querySelector<HTMLElement>('.part')!;
  const unit = root.querySelector<HTMLElement>('.unit')!;
  const how = root.querySelector<HTMLElement>('.how')!;
  const detail = root.querySelector<HTMLElement>('.detail')!;
  const said = root.querySelector<HTMLElement>('.said')!;
  let current = opensOn(lifts);
  let saying = 0;

  function pick(index: number) {
    if (index === current) return;
    wheel.children[current].setAttribute('aria-selected', 'false');
    wheel.children[index].setAttribute('aria-selected', 'true');
    wheel.setAttribute('aria-activedescendant', `lift-${index}`);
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
    detail.textContent = record.detail;
    clearTimeout(saying);
    saying = window.setTimeout(() => (said.textContent = record.said), 500);
    root.classList.remove('tick');
    void root.offsetWidth;
    root.classList.add('tick');
  }

  function draw(at: number) {
    names.forEach((name, i) => Object.assign(name.style, onDrum(i - at)));
    teeth.setAttribute('d', teethAt(at));
    pick(clamp(Math.round(at), lifts.length - 1));
  }

  const go = scroller(wheel, 'y', liftStep, draw);
  wheel.addEventListener('click', (event) => {
    const index = tapped(wheel, event);
    if (index >= 0) go(index);
  });
}

function monthStrip(root: HTMLElement, months: Month[]) {
  const strip = root.querySelector<HTMLElement>('.strip')!;
  const names = [...strip.querySelectorAll<HTMLElement>('.month > span')];
  const toggle = root.querySelector<HTMLButtonElement>('.toggle')!;
  const count = root.querySelector<HTMLElement>('.count')!;
  const list = root.querySelector<HTMLElement>('.list')!;
  const rows = root.querySelector<HTMLElement>('.list ul')!;
  let current = months.length - 1;
  let listed = -1;
  let open = false;
  let settling = 0;

  /** While the list is open it follows the strip, once the strip has come to rest. */
  function show() {
    if (!open || listed === current) return;
    listed = current;
    const { workouts } = months[current];
    rows.replaceChildren(
      ...workouts.map(({ day, date, focus }, i) => {
        const row = document.createElement('li');
        row.style.setProperty('--i', String(i));
        const time = document.createElement('time');
        time.dateTime = date;
        time.textContent = String(day);
        const text = document.createElement('span');
        text.textContent = focus;
        row.append(time, text);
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
      strip.children[current].classList.remove('on');
      strip.children[index].classList.add('on');
      current = index;
      count.textContent = countOf(months[index]);
      toggle.disabled = months[index].workouts.length === 0;
    }
    clearTimeout(settling);
    settling = window.setTimeout(show, 140);
  }

  const go = scroller(strip, 'x', monthStep, draw);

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
    go(index);
  }

  toggle.addEventListener('click', () => setOpen(!open));
  strip.addEventListener('click', (event) => {
    const index = tapped(strip, event);
    if (index >= 0) tap(index);
  });
  strip.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    tap(current);
  });
}

/** The page arrives drawn, with the opening lift and the newest month in place. This makes it turn. */
export function startPersonalRecords(root: HTMLElement, records: Records) {
  liftWheel(root.querySelector<HTMLElement>('.lifts')!, records.lifts);
  monthStrip(root.querySelector<HTMLElement>('.months')!, monthsOf(records.workouts));
}
