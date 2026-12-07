import React from 'react';

const TONES = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  navy: 'bg-navy-900 text-white border-navy-800',
  teal: 'bg-teal-50 text-teal-800 border-teal-200',
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  orange: 'bg-orange-50 text-orange-800 border-orange-200',
  rose: 'bg-rose-50 text-rose-800 border-rose-200',
  blue: 'bg-blue-50 text-blue-800 border-blue-200',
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
