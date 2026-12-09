import React from 'react';

const TONES = {
  neutral: 'bg-slate-500/20 text-slate-200 border-slate-400/30',
  navy: 'bg-navy-800/80 text-cyan-200 border-sky-400/35',
  teal: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/35',
  emerald: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35',
  amber: 'bg-amber-500/20 text-amber-300 border-amber-400/35',
  orange: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
  rose: 'bg-rose-500/20 text-rose-300 border-rose-400/35',
  blue: 'bg-blue-500/20 text-blue-200 border-blue-400/35',
};

export function Badge({ children, tone = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium rounded-full border ${TONES[tone] || TONES.neutral
        } ${className}`}
    >
      {children}
    </span>
  );
}

export function classificationTone(classification) {
  switch (classification) {
    case 'Highly Confidential':
      return 'rose';
    case 'Confidential':
      return 'orange';
    case 'Internal':
      return 'blue';
    case 'Public':
      return 'emerald';
    default:
      return 'neutral';
  }
}

export function statusTone(status) {
  switch (String(status || '').toLowerCase()) {
    case 'active':
    case 'final':
    case 'approved':
    case 'verified':
    case 'completed':
    case 'signed':
    case 'success':
      return 'emerald';
    case 'shared':
    case 'fulfilled':
      return 'teal';
    case 'pending':
    case 'pending_approval':
    case 'draft':
      return 'amber';
    case 'revoked':
    case 'suspended':
    case 'rejected':
    case 'failed':
    case 'denied':
    case 'failure':
    case 'locked':
      return 'rose';
    case 'expired':
    case 'inactive':
      return 'neutral';
    default:
      return 'neutral';
  }
}
