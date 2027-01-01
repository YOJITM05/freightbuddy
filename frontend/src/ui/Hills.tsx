import React from 'react';

/** Three rows of soft hills that drift a little with the pointer. */
export const Hills: React.FC = () => (
  <svg className="hills" viewBox="0 0 1200 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path className="hills__far" d="M-60 120Q100 60 260 96T580 96T900 96T1260 96V220H-60z" />
    <path className="hills__mid" d="M-60 158Q100 110 300 142T660 138T1000 142T1260 138V220H-60z" />
    <path className="hills__near" d="M-60 190Q160 150 400 178T820 176T1260 178V220H-60z" />
  </svg>
);
