import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

const STYLES = {
  info: 'bg-sky-500/15 border-sky-400/35 text-sky-100',
  success: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100',
  warning: 'bg-amber-500/15 border-amber-400/35 text-amber-100',
  error: 'bg-rose-500/15 border-rose-400/35 text-rose-100',
};

const ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: ShieldAlert,
};

function safeNode(node) {
  if (
    node &&
    typeof node === 'object' &&
    !Array.isArray(node) &&
    !React.isValidElement(node)
  ) {
    return node.message || node.error || node.code || JSON.stringify(node);
  }
  return node;
}

export function Alert({ type = 'info', title, children, className = '' }) {
  const Icon = ICONS[type] || Info;
  return (
    <div className={`flex items-start gap-3 p-3.5 rounded-lg border text-sm backdrop-blur-sm ${STYLES[type]} ${className}`}>
      <Icon className="w-4 h-4 mt-0.5 shrink-0" />
      <div className="flex-1">
        {title && <div className="font-semibold mb-0.5">{safeNode(title)}</div>}
        <div className="text-xs leading-relaxed opacity-90">{safeNode(children)}</div>
      </div>
    </div>
  );
}
