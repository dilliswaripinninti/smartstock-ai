import React from 'react';

export const SkeletonCard: React.FC<{ rows?: number }> = ({ rows = 3 }) => {
  return (
    <div className="p-6 rounded-2xl bg-slate-900/50 border border-slate-800/80 space-y-4">
      <div className="h-6 bg-slate-800 rounded-lg w-1/3 skeleton-box" />
      <div className="space-y-2">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-4 bg-slate-800/60 rounded-md skeleton-box" style={{ width: `${80 - i * 15}%` }} />
        ))}
      </div>
    </div>
  );
};

export const SkeletonTable: React.FC<{ rows?: number; cols?: number }> = ({ rows = 5, cols = 6 }) => {
  return (
    <div className="rounded-2xl bg-slate-900/40 border border-slate-800/80 p-4 space-y-3">
      <div className="h-10 bg-slate-800/60 rounded-xl skeleton-box" />
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
          {Array.from({ length: cols }).map((_, c) => (
            <div key={c} className="h-8 bg-slate-800/40 rounded-lg skeleton-box" />
          ))}
        </div>
      ))}
    </div>
  );
};
