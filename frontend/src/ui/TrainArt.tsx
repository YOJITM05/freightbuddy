import React from 'react';

export type WagonKind = 'coal' | 'covered' | 'container' | 'tank' | 'truck' | 'hopper';

/** Indian Railways wagon codes say what the wagon is, so the drawing matches the train. */
export function wagonKind(rakeNumber: string): WagonKind {
  const code = rakeNumber.toUpperCase();
  if (code.startsWith('BOXN')) return 'coal';
  if (code.startsWith('BLC')) return 'container';
  if (code.startsWith('BT')) return 'tank';
  if (code.startsWith('RORO')) return 'truck';
  if (code.startsWith('BOBY') || code.startsWith('BOBR')) return 'hopper';
  return 'covered';
}

const W = 46, GAP = 4, LOCO = 62;

const Wheel: React.FC<{ x: number }> = ({ x }) => (
  <g className="wheel">
    <circle cx={x} cy="30" r="4" fill="#26304F" />
    <path d={`M${x - 4} 30h8M${x} 26v8`} stroke="#AEB7CF" strokeWidth="1" />
  </g>
);

const Body: React.FC<{ kind: WagonKind; i: number }> = ({ kind, i }) => {
  switch (kind) {
    case 'coal':
      return <><path d="M3 13q5-7 10-4 5-5 10-2 6-4 10 1 6-1 10 5z" fill="#2B3148" /><path d="M1 12h44v14H1z" fill="#9A5236" /><path d="M9 12v14M18 12v14M28 12v14M37 12v14" stroke="#7A3D27" strokeWidth="1.6" /></>;
    case 'container':
      return <><path d="M1 17h44v8H1z" fill={['#E2703A', '#2E8B74', '#5B76E8'][i % 3]} /><path d="M1 7h44v9H1z" fill={['#5B76E8', '#E2703A', '#2E8B74'][i % 3]} /><path d="M8 8v7M15 8v7M22 8v7M29 8v7M36 8v7M8 18v6M15 18v6M22 18v6M29 18v6M36 18v6" stroke="#fff" strokeOpacity=".35" /></>;
    case 'tank':
      return <><rect x="2" y="10" width="42" height="15" rx="7.5" fill="#C9D0E0" /><rect x="19" y="6.5" width="8" height="5" rx="1.5" fill="#9AA4BC" /><path d="M4 15h38" stroke="#fff" strokeWidth="2" strokeLinecap="round" /><path d="M13 10v15M33 10v15" stroke="#9AA4BC" strokeWidth="1.5" /></>;
    case 'truck':
      return <><path d="M1 23h44v3H1z" fill="#6B7693" /><path d="M5 8h22v13H5z" fill="#F0A33C" /><path d="M28 12h7l5 5v4H28z" fill="#E2703A" /><path d="M31 14h3.5l2.5 3h-6z" fill="#E8EDF8" /><circle cx="11" cy="21.5" r="2.2" fill="#26304F" /><circle cx="22" cy="21.5" r="2.2" fill="#26304F" /><circle cx="35" cy="21.5" r="2.2" fill="#26304F" /></>;
    case 'hopper':
      return <><path d="M5 11q8-5 14-2 9-4 22 2z" fill="#5A3A30" /><path d="M1 11h44l-6 15H7z" fill="#7887A8" /><path d="M14 11l2 15M23 11v15M32 11l-2 15" stroke="#5E6C8C" strokeWidth="1.6" /></>;
    default:
      return <><path d="M1 12q0-5 6-5h32q6 0 6 5v14H1z" fill="#A85E40" /><path d="M16 11h14v15H16z" fill="#934D32" /><path d="M23 11v15M8 9v17M38 9v17" stroke="#7A3D27" strokeWidth="1.4" /></>;
  }
};

interface Props { kinds: WagonKind[]; moving?: boolean; className?: string }

/** A goods train seen from the side, engine on the right. */
export const TrainArt: React.FC<Props> = ({ kinds, moving = false, className = '' }) => {
  const width = kinds.length * (W + GAP) + LOCO;
  const loco = kinds.length * (W + GAP);
  return (
    <svg className={`train ${moving ? 'is-moving' : ''} ${className}`} viewBox={`0 0 ${width} 35`} style={{ aspectRatio: `${width} / 35` }} aria-hidden="true">
      {kinds.map((kind, i) => (
        <g key={i} transform={`translate(${i * (W + GAP)} 0)`}>
          <path d="M44 25h8" stroke="#26304F" strokeWidth="2" />
          <Body kind={kind} i={i} />
          {[7, 15, 31, 39].map((x) => <Wheel key={x} x={x} />)}
        </g>
      ))}
      <g transform={`translate(${loco} 0)`}>
        <path d="M17 8l5-6h10M22 2l5 6" stroke="#8C97B5" strokeWidth="1.4" fill="none" />
        <path d="M1 8h46q4 0 6 3l7 9v6H1z" fill="#0E8A74" />
        <path d="M1 17h56l3 3.6V22H1z" fill="#FFC53D" />
        <path d="M46 10.500h2.500q1.5 0 2.5 1.400l2.4 3.200H46z" fill="#E8F1FF" />
        <path d="M8 11h6M18 11h6M28 11h6M8 14h6M18 14h6M28 14h6" stroke="#0A6656" strokeWidth="1.3" />
        <circle cx="58.5" cy="23" r="1.5" fill="#fff" />
        {[8, 17, 26, 37, 46, 55].map((x) => <Wheel key={x} x={x} />)}
      </g>
    </svg>
  );
};

/** Front of the engine, for small markers. */
export const EngineMark: React.FC = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="currentColor" /><path d="M5.5 5.500h9v4h-9z" fill="var(--eye, #fff)" /><circle cx="6.5" cy="13" r="1.2" fill="var(--eye, #fff)" /><circle cx="13.5" cy="13" r="1.2" fill="var(--eye, #fff)" /><path d="M5 18l1.5-2M15 18l-1.5-2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
);

/** One wagon from the side, for pins and lists. */
export const WagonIcon: React.FC<{ kind: WagonKind }> = ({ kind }) => (
  <svg viewBox="0 5 46 30" aria-hidden="true"><Body kind={kind} i={1} />{[9, 37].map((x) => <circle key={x} cx={x} cy="30" r="4" fill="#26304F" />)}</svg>
);
