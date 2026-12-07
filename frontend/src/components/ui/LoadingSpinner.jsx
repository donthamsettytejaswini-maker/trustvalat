import React from 'react';
import { Shield } from 'lucide-react';

export function LoadingSpinner({ label = 'Verifying Zero-Trust session...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-500">
      <div className="relative flex items-center justify-center">
        <div className="w-10 h-10 border-3 border-surface-border border-t-shield-teal rounded-full animate-spin" />
        <Shield className="w-4 h-4 text-navy-900 absolute" />
      </div>
      <span className="text-xs font-medium">{label}</span>
    </div>
  );
}
