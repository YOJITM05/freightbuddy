import React, { useEffect, useState } from 'react';

interface ToastItem { id: number; text: string; bad: boolean }
type Listener = (t: ToastItem) => void;

const listeners = new Set<Listener>();
let next = 1;

/** Short message at the edge of the screen. Use bad for something that did not work. */
export function toast(text: string, bad = false) {
  const item = { id: next++, text, bad };
  listeners.forEach((l) => l(item));
}

export const Toasts: React.FC = () => {
  const [items, setItems] = useState<ToastItem[]>([]);
  const close = (id: number) => setItems((all) => all.filter((i) => i.id !== id));
  useEffect(() => {
    const timers = new Set<number>();
    const add: Listener = (item) => {
      setItems((all) => [...all.slice(-2), item]);
      timers.add(window.setTimeout(() => close(item.id), 7000));
    };
    listeners.add(add);
    return () => { listeners.delete(add); timers.forEach(clearTimeout); };
  }, []);
  return (
    <div className="toasts" role="status">
      {items.map((i) => (
        <div key={i.id} className={`toast${i.bad ? ' toast--bad' : ''}`}>
          <span>{i.text}</span>
          <button type="button" onClick={() => close(i.id)} aria-label="Dismiss message">Close</button>
        </div>
      ))}
    </div>
  );
};
