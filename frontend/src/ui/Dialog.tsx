import React, { useLayoutEffect, useRef } from 'react';

interface Props { label: string; onClose: () => void; className?: string; children: React.ReactNode }

/** A native dialog: it keeps focus inside, and Escape or a click outside closes it. */
export const Dialog: React.FC<Props> = ({ label, onClose, className = '', children }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
    // The first button gets focus, which would scroll a long slip to its end.
    if (el) el.scrollTop = 0;
    return () => el?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`dialog ${className}`}
      aria-label={label}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="dialog__in">{children}</div>
    </dialog>
  );
};
