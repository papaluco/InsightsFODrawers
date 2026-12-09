// Shared class strings for buttons and inputs (kept out of primitives.tsx so that file only exports components).
export const btnPrimary =
  'inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-dark disabled:opacity-40 disabled:cursor-not-allowed transition-colors';
export const btnSecondary =
  'inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 text-sm font-semibold hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors';
/** Amber outline: "send it back" actions (Request change), so they never read as Submit or Approve. */
export const btnWarning =
  'inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-sm font-semibold hover:bg-amber-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors';
export const btnDanger =
  'inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors';
export const inputCls =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-gray-100 disabled:text-gray-500';

// Filter card field styles, copied from the Reports filter section.
export const filterLabelCls = 'block text-[10px] font-bold text-gray-400 uppercase tracking-[0.15em] mb-2';
export const filterFieldCls =
  'w-full border-gray-200 rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm p-2.5 border transition-all';

/** Add to a button class for compact in-row actions. */
export const btnSm = '!px-3 !py-1.5 !text-xs';
