import React from 'react';

export function Input({ label, error, hint, className = '', ...props }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="block text-xs font-semibold text-slate-200 mb-1.5">{label}</span>}
      <input
        className={`w-full px-3 py-2 text-sm bg-navy-950/80 text-white placeholder-slate-400 border rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400/40 focus:border-cyan-400 transition-colors disabled:opacity-60 ${
          error ? 'border-rose-400' : 'border-surface-border'
        }`}
        {...props}
      />
      {hint && !error && <span className="block text-[11px] text-slate-400 mt-1">{hint}</span>}
      {error && <span className="block text-[11px] text-rose-400 mt-1">{error}</span>}
    </label>
  );
}

export function Select({ label, error, children, className = '', ...props }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="block text-xs font-semibold text-slate-200 mb-1.5">{label}</span>}
      <select
        className={`w-full px-3 py-2 text-sm bg-navy-950/90 text-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400/40 focus:border-cyan-400 disabled:opacity-60 ${
          error ? 'border-rose-400' : 'border-surface-border'
        }`}
        {...props}
      >
        {children}
      </select>
      {error && <span className="block text-[11px] text-rose-400 mt-1">{error}</span>}
    </label>
  );
}

export function Textarea({ label, error, className = '', ...props }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="block text-xs font-semibold text-slate-200 mb-1.5">{label}</span>}
      <textarea
        className={`w-full px-3 py-2 text-sm bg-navy-950/80 text-white placeholder-slate-400 border rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-400/40 focus:border-cyan-400 disabled:opacity-60 ${
          error ? 'border-rose-400' : 'border-surface-border'
        }`}
        {...props}
      />
      {error && <span className="block text-[11px] text-rose-400 mt-1">{error}</span>}
    </label>
  );
}

export function Checkbox({ label, description, checked, onChange, disabled = false }) {
  return (
    <label className="flex items-start gap-2.5 cursor-pointer select-none">
      <input
        type="checkbox"
        checked={Boolean(checked)}
        onChange={onChange}
        disabled={disabled}
        className="mt-0.5 w-4 h-4 rounded border-sky-400/40 bg-navy-950 text-cyan-500 focus:ring-cyan-400"
      />
      <div>
        <span className="block text-sm font-medium text-slate-100">{label}</span>
        {description && <span className="block text-xs text-slate-400">{description}</span>}
      </div>
    </label>
  );
}
