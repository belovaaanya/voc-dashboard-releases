 

import { element } from '../ui/dom.js';



export function slider({ label, title, min, max, step, value, format, onInput, onChange }) {
  const field = element('label', 'slider');
  const shown = element('output', 'slider__value');
  const input = element('input', 'slider__input');
  const profile = element('span', 'slider__profile');
  const ends = element('span', 'slider__ends');
  const low = element('span');
  const high = element('span');
  const range = { min, max };
  let marks = [];
  input.type = 'range';
  input.setAttribute('step', String(step));
  input.setAttribute('aria-label', label);
   
  if (title) field.title = input.title = title;
  for (const node of [shown, profile, ends]) node.setAttribute('aria-hidden', 'true');

  const share = (at) => (range.max > range.min ? (at - range.min) / (range.max - range.min) : 0);
  const show = (next) => {
    shown.textContent = format(next);
    input.setAttribute('aria-valuetext', format(next));
    input.style.setProperty('--slider-fill', String(share(next)));
    const nearest = marks.reduce((best, mark) => (best && Math.abs(best.value - next) <= Math.abs(mark.value - next) ? best : mark), null);
    for (const mark of marks) mark.node.classList.toggle('slider__mark--current', mark === nearest);
  };
  const setValue = (next) => {
    if (Number(input.value) !== next) input.value = String(next);
    show(next);
  };
  const setRange = (next) => {
    Object.assign(range, { min: next.min, max: next.max });
    input.setAttribute('min', String(range.min));
    input.setAttribute('max', String(range.max));
     
    const fixed = range.max <= range.min;
    input.setAttribute('aria-disabled', String(fixed));
    low.textContent = format(range.min);
    high.textContent = fixed ? '' : format(range.max);
  };
  const setProfile = (points) => {
    marks = (points ?? []).map(({ value: at, level, title: hint }) => {
      const node = element('span', 'slider__mark');
      node.style.setProperty('--mark-at', String(share(at)));
      node.style.setProperty('--mark-level', String(level));
      node.title = hint;
      return { value: at, node };
    });
    profile.replaceChildren(...marks.map(({ node }) => node));
    show(Number(input.value));
  };
  input.addEventListener('input', () => {
    show(Number(input.value));
    onInput(Number(input.value));
  });
  input.addEventListener('change', () => onChange(Number(input.value)));
  const head = element('span', 'slider__head');
  head.append(element('span', 'slider__label', label), shown);
  ends.append(low, high);
  field.append(head, profile, input, ends);
  setRange(range);
  setValue(value);
  return { field, input, setValue, setRange, setProfile };
}
