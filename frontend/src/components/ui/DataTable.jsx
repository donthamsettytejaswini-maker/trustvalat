import React from 'react';

export function DataTable({ columns, rows, emptyMessage = 'No records found.', keyField = 'id' }) {
  return (
    <div className="overflow-x-auto vs-scrollbar">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-surface-border bg-surface-muted/70">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 ${col.className || ''
                  }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-border text-sm">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center text-slate-400 text-sm">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row, idx) => (
              <tr
                key={row[keyField] || row._id || idx}
                className="hover:bg-surface-page/70 transition-colors"
              >
                {columns.map((col) => (
                  <td key={col.key} className={`px-4 py-3 align-middle ${col.cellClassName || ''}`}>
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
