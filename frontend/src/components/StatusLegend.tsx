import React from 'react';

interface Props {
  activeFilter: string;
  onSelectFilter: (filter: string) => void;
}

export const StatusLegend: React.FC<Props> = ({ activeFilter, onSelectFilter }) => {
  const items = [
    { key: 'ALL', label: 'All Active', color: 'bg-slate-500' },
    { key: 'ON TIME', label: 'On Time', color: 'bg-emerald-500' },
    { key: 'DELAYED', label: 'Delayed', color: 'bg-amber-500' },
    { key: 'CRITICAL', label: 'Critical (>2h)', color: 'bg-red-500' },
  ];

  return (
    <div className="glass-panel p-3 rounded-xl flex items-center gap-2 border border-slate-700/50 shadow-xl">
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 mr-2">Filter Status:</span>
      <div className="flex gap-1.5">
        {items.map((item) => {
          const isActive = activeFilter === item.key;
          return (
            <button
              key={item.key}
              onClick={() => onSelectFilter(item.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 ${
                isActive
                  ? 'bg-slate-800 text-white shadow-md ring-1 ring-emerald-500/50'
                  : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <span className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
