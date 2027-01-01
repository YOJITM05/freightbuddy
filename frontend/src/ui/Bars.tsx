import React from 'react';

interface Row { key: string | number; label: string; value: number; detail?: string }

/** Horizontal bars in one colour, longest first, each with its value at the tip. */
export const Bars: React.FC<{ label: string; rows: Row[]; unit: string; max?: number }> = ({ label, rows, unit, max }) => {
  const top = max ?? Math.max(...rows.map((r) => r.value), 0);
  return (
    <ul className="bars" aria-label={label}>
      {rows.map((r, i) => (
        <li key={r.key} tabIndex={r.detail ? 0 : undefined}>
          <span className="bars__name">{r.label}</span>
          <span className="bars__row">
            <i style={{ '--w': top ? r.value / top : 0, '--i': i } as React.CSSProperties} />
            <b>{r.value.toLocaleString('en-IN')}{unit}</b>
          </span>
          {r.detail && <span className="bars__tip">{r.detail}</span>}
        </li>
      ))}
    </ul>
  );
};
