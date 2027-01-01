import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

export const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A number that counts to its value when it first shows and whenever it changes. */
export const Count: React.FC<{ value: number; digits?: number; suffix?: string }> = ({ value, digits = 0, suffix = '' }) => {
  const [shown, setShown] = useState(prefersStill() ? value : 0);
  const from = useRef(0);
  useEffect(() => {
    if (prefersStill()) { setShown(value); return; }
    const begin = from.current;
    let id = 0, start: number | null = null;
    const frame = (now: number) => {
      start ??= now;
      const t = Math.min(1, (now - start) / 800);
      from.current = begin + (value - begin) * (1 - Math.pow(1 - t, 3));
      setShown(from.current);
      if (t < 1) id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return (
    <>
      <span aria-hidden="true">{shown.toFixed(digits)}{suffix}</span>
      <span className="sr">{value.toFixed(digits)}{suffix}</span>
    </>
  );
};

/** Lets the soft highlight follow the pointer on a card or header. */
export const spot = (e: React.PointerEvent<HTMLElement>) => {
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - box.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - box.top}px`);
};

/** A highlight that slides to the chosen item. Mark that item with data-on="true". */
export const Glide: React.FC<{ on: string }> = ({ on }) => {
  const pill = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = pill.current, group = el?.parentElement;
    if (!el || !group) return;
    const place = () => {
      const item = group.querySelector<HTMLElement>('[data-on="true"]');
      el.style.opacity = item ? '1' : '0';
      if (!item) return;
      el.style.width = `${item.offsetWidth}px`;
      el.style.height = `${item.offsetHeight}px`;
      el.style.transform = `translate(${item.offsetLeft}px, ${item.offsetTop}px)`;
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(group);
    group.querySelectorAll('[data-on]').forEach((i) => watch.observe(i));
    return () => watch.disconnect();
  }, [on]);
  return <span ref={pill} className="glide" aria-hidden="true" />;
};

interface ChoiceProps<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { key: T; label: string; count?: number }[];
}

/** One choice out of a few, with a sliding highlight. */
export function Choices<T extends string>({ label, value, onChange, options }: ChoiceProps<T>) {
  return (
    <div className="choices" role="group" aria-label={label}>
      <Glide on={value} />
      {options.map((o) => (
        <button key={o.key} type="button" data-on={o.key === value} aria-pressed={o.key === value} onClick={() => onChange(o.key)}>
          {o.label}{o.count !== undefined && <span className="choices__n">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}
