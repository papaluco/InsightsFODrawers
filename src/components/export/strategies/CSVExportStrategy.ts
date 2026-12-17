import type { ICSVData } from '../contracts/ExportContracts';

function escapeCell(value: string | number | null): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const CSVExportStrategy = {
  execute(data: ICSVData): void {
    const header = data.headers.map(h => escapeCell(String(h).toUpperCase())).join(',');
    const body = data.rows.map(row => row.map(escapeCell).join(',')).join('\r\n');
    const csv = '﻿' + header + '\r\n' + body; // BOM for Excel UTF-8

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = data.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },
};
