import React from 'react';
import { spot } from './motion';
import { Hills } from './Hills';

/** Page header over soft hills. Children sit under the title. */
export const Band: React.FC<{ title: React.ReactNode; lead?: React.ReactNode; action?: React.ReactNode; children?: React.ReactNode }> = ({ title, lead, action, children }) => (
  <header className="band" onPointerMove={spot}>
    <Hills />
    <div className="band__top">
      <div>
        <h1>{title}</h1>
        {lead && <p>{lead}</p>}
      </div>
      {action && <div className="band__action">{action}</div>}
    </div>
    {children}
  </header>
);

export const Problem: React.FC<{ text: string; onRetry?: () => void }> = ({ text, onRetry }) => (
  <div className="problem" role="alert">
    <p>{text}</p>
    {onRetry && <button type="button" className="btn btn--line" onClick={onRetry}>Try again</button>}
  </div>
);

export const Loading: React.FC<{ text: string }> = ({ text }) => (
  <div className="loading" role="status"><span className="loading__rail" aria-hidden="true"><i /></span>{text}</div>
);
