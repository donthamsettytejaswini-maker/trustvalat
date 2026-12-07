import React from 'react';

export function Input({ label, error, hint, className = '', ...props }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="block text-xs font-semibold text-slate-700 mb-1.5">{label}</span>}
      <input
        className={`w-full px-3 py-2 text-sm bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-shield-teal/30 focus:border-shield-teal transition-colors ${error ? 'border-rose-400' : 'border-surface-border'
          }`}
        {...props}
      />
      {hint && !error && <span className="block text-[11px] text-slate-500 mt-1">{hint}</span>}
      {error && <span className="block text-[11px] text-rose-600 mt-1">{error}</span>}
    </label>
  );
}

export function Select({ label, error, children, className = '', ...props }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="block text-xs font-semibold text-slate-700 mb-1.5">{label}</span>}
      <select
        className={`w-full px-3 py-2 text-sm bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-shield-teal/30 focus:border-shield-teal ${error ? 'border-rose-400' : 'border-surface-border'
          }`}
        {...props}
      >
        {children}
      </select>
      {error && <span className="block text-[11px] text-rose-600 mt-1">{error}</span>}
    </label>
  );
}

export function Textarea({ label, error, className = '', ...props }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="block text-xs font-semibold text-slate-700 mb-1.5">{label}</span>}
      <textarea
        className={`w-full px-3 py-2 text-sm bg-white border rounded-lg focus:outline-none focus:ring-2 focus:ring-shield-teal/30 focus:border-shield-teal ${error ? 'border-rose-400' : 'border-surface-border'
          }`}
        {...props}
      />
      {error && <span className="block text-[11px] text-rose-600 mt-1">{error}</span>}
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
        className="mt-0.5 w-4 h-4 rounded border-slate-300 text-shield-teal focus:ring-shield-teal"
      />
      <div>
        <span className="block text-sm font-medium text-slate-800">{label}</span>
        {description && <span className="block text-xs text-slate-500">{description}</span>}
      </div>
    </label>
  );
}
