import React from 'react';

export function Card({ children, className = '' }) {
  return (
    <div
      className={`bg-surface-card backdrop-blur-md border border-surface-border rounded-xl shadow-card text-slate-100 ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className = '' }) {
  return (
    <div
      className={`px-5 py-3.5 border-b border-surface-border flex flex-wrap items-center justify-between gap-3 ${className}`}
    >
      <div>
        <h3 className="text-sm font-semibold text-white tracking-tight">{title}</h3>
        {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2">{action}</div>}
    </div>
  );
}

export function CardContent({ children, className = '' }) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}
