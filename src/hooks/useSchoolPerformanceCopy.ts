import { useCallback } from 'react';
import { KPI_TYPES } from '../constants';
import { ExtendedKPIColumnKey, KPI, SchoolPerformance } from '../types';
import { toast } from '../components/common/Toast';

interface UseSchoolPerformanceCopyProps {
  metrics: SchoolPerformance[];
  kpis: KPI[];
  extendedColumns?: ExtendedKPIColumnKey[];
  isInventoryValueEnabled: boolean;
}

export const useSchoolPerformanceCopy = ({
  metrics,
  kpis,
  extendedColumns,
  isInventoryValueEnabled,
}: UseSchoolPerformanceCopyProps) => {
  
  const copyGridToClipboard = useCallback(async (overrideMetrics?: SchoolPerformance[]) => {
    const data = overrideMetrics ?? metrics;
    const isActive = (name: string) => kpis?.some(k => k.name === name && k.isActive);

    const isEcoDisActive = isActive(KPI_TYPES.ECODIS);
    const isMealsActive = isActive(KPI_TYPES.MEALS);
    const isMEQsActive = isActive(KPI_TYPES.MEQS);
    const isBreakfastActive = isActive(KPI_TYPES.BREAKFAST);
    const isLunchActive = isActive(KPI_TYPES.LUNCH);
    const isSnackActive = isActive(KPI_TYPES.SNACK);
    const isSupperActive = isActive(KPI_TYPES.SUPPER);
    const isRevenueActive = isActive(KPI_TYPES.REVENUE);
    const isWasteActive = isActive(KPI_TYPES.WASTE);
    const isInventoryActive = isActive(KPI_TYPES.INVENTORY) && isInventoryValueEnabled;

    const headers = ['School'];
    if (isEcoDisActive) headers.push('Eco Dis %');
    if (isMealsActive) headers.push('Meals');
    if (isMEQsActive) headers.push('MEQs');
    if (isBreakfastActive) headers.push('Breakfast %');
    if (isLunchActive) headers.push('Lunch %');
    if (isSnackActive) headers.push('Snack %');
    if (isSupperActive) headers.push('Supper %');
    if (isRevenueActive) headers.push('Revenue');
    if (isWasteActive) headers.push('Waste');
    if (isInventoryActive) headers.push('Inv. Value');
    if (extendedColumns?.includes('inventoryTurnoverRate')) headers.push('Turnover');
    if (extendedColumns?.includes('physicalInventoryDiscrepancy')) headers.push('Inv. Discr.');
    if (extendedColumns?.includes('mplh')) headers.push('MPLH');
    if (extendedColumns?.includes('pna')) headers.push('PNA');
    if (extendedColumns?.includes('enp')) headers.push('ENP');
    if (extendedColumns?.includes('aLaCarte')) headers.push('A La Carte');
    if (extendedColumns?.includes('reimbursables')) headers.push('Reimbursement');

    const currency = (n: number | null | undefined) =>
      `${(n ?? 0) < 0 ? '-' : ''}$${Math.abs(n ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const decimal = (n: number) =>
      n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const rows = data.map(school => {
      const row = [school.schoolName || ''];
      if (isEcoDisActive) row.push(`${school.ecoDis || 0}%`);
      if (isMealsActive) row.push((school.meals ?? 0).toLocaleString());
      if (isMEQsActive) row.push((school.meQs ?? 0).toLocaleString());
      if (isBreakfastActive) row.push(`${school.breakfast || 0}%`);
      if (isLunchActive) row.push(`${school.lunch || 0}%`);
      if (isSnackActive) row.push(`${school.snack || 0}%`);
      if (isSupperActive) row.push(`${school.supper || 0}%`);
      if (isRevenueActive) row.push(currency(school.revenue));
      if (isWasteActive) row.push(currency(school.waste));
      if (isInventoryActive) row.push(currency(school.inventoryValue));
      if (extendedColumns?.includes('inventoryTurnoverRate')) row.push(school.inventoryTurnoverRate || '0');
      if (extendedColumns?.includes('physicalInventoryDiscrepancy')) row.push(school.physicalInvDiscrepancy ? currency(school.physicalInvDiscrepancy) : '$0.00');
      if (extendedColumns?.includes('mplh')) row.push(school.mplh ? decimal(school.mplh) : '0.00');
      if (extendedColumns?.includes('pna')) row.push(school.pna != null ? `${school.pna}%` : '0%');
      if (extendedColumns?.includes('enp')) row.push(school.enp != null ? `${school.enp}%` : '0%');
      if (extendedColumns?.includes('aLaCarte')) row.push(school.alaCarte != null ? currency(school.alaCarte) : '$0.00');
      if (extendedColumns?.includes('reimbursables')) row.push(school.reimbursables != null ? currency(school.reimbursables) : '$0.00');
      return row;
    });

    const text = [headers, ...rows].map(r => r.join('\t')).join('\n');
    const sizeKB = Math.round(new Blob([text]).size / 1024);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      toast.error('Failed to copy — please try again');
    }
  }, [metrics, kpis, extendedColumns, isInventoryValueEnabled]);

  return { copyGridToClipboard };
};
