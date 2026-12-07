import React from 'react';

const VARIANTS = {
  primary:
    'bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold shadow-sm border border-sky-400/40',
  navy: 'bg-navy-800 hover:bg-navy-700 text-white border border-sky-400/25 shadow-sm',
  teal: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold shadow-sm',
  emerald: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold shadow-sm',
  outline:
    'bg-navy-900/75 hover:bg-navy-800 text-slate-100 border border-sky-400/25 shadow-sm',
  darkOutline: 'bg-white/5 hover:bg-white/15 text-slate-100 border border-slate-400/30 shadow-sm',
  darkHighlight:
    'bg-sky-500/15 hover:bg-sky-500/30 text-cyan-200 hover:text-white border border-cyan-400/45 shadow-sm',
  ghost: 'bg-transparent hover:bg-sky-500/10 text-slate-200',
  danger: 'bg-rose-600 hover:bg-rose-500 text-white shadow-sm',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-sm',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  loading = false,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && (
        <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
      )}
      {children}
    </button>
  );
}
