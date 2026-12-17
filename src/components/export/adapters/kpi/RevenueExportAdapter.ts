import type { IKpiExportAdapter } from '../IKpiExportAdapter';
import type { ExportContext, ICSVData, IPDFKpiData } from '../../contracts/ExportContracts';
import type { RevenuePayload } from '../../../../types';
import { fmtPct, fmtUSD, toPdfTextParts } from '../formatters';
import { buildRevenueSummary } from '../../../../utility/kpiSummaries';
import { getExportStatus } from '../../../../utility/benchmarkStatusColor';
import { formatSignedDifference } from '../../../../utility/kpiDifference';

export class RevenueExportAdapter implements IKpiExportAdapter {

  toPDFData(ctx: ExportContext): IPDFKpiData {
    const d = ctx.rawData as RevenuePayload;
    // Same resolution as RevenueDetails: sign from the number, colour from the verdict
    const status = getExportStatus(d.benchmarkStatusId);

    return {
      kpiName: 'Revenue',
      kpiValue: fmtUSD(d.totalRevenue),
      benchmark: fmtUSD(d.benchmark),
      status,
      dateRange: ctx.dateRange,
      siteName: ctx.siteName,
      generatedAt: new Date().toISOString(),
      hideTopSummary: true,
      sections: [
        {
          type: 'grid' as const,
          title: 'Revenue Overview',
          columns: 3,
          showSeparators: true,
          // Same wording as the drawer's Revenue overview.
          subtitleParts: toPdfTextParts(
            buildRevenueSummary({
              actual: d.totalRevenue ?? 0,
              benchmark: d.benchmark ?? 0,
              difference: d.revenueDifference ?? 0,
              totalMeals: d.totalMeals,
              totalAlaCarte: d.totalAlaCarte,
              totalOther: d.totalOther,
              format: fmtUSD,
            }),
            status,
          ),
          items: [
            { label: 'ACTUAL REVENUE',   value: fmtUSD(d.totalRevenue), status },
            { label: 'EXPECTED REVENUE', value: fmtUSD(d.benchmark) },
            { label: 'DIFFERENCE', value: formatSignedDifference(d.revenueDifference, fmtUSD), subValue: `(${formatSignedDifference(d.revenueDifferencePercentage, fmtPct)})`, status },
          ],
        },
        {
          type: 'table' as const, title: 'Meals', headers: ['Category', 'Revenue'],
          highlightRows: [3, 7],
          grandTotalRows: [9],
          unbanded: true,
          rows: [
            ['Student Meal Sales (Free)',          fmtUSD(d.studentFree)],
            ['Student Meal Sales (Reduced)',        fmtUSD(d.studentReduced)],
            ['Student Meal Sales (Paid)',           fmtUSD(d.studentPaid)],
            ['Total Student Meal Sales',            fmtUSD(d.totalStudentMealSales)],
            ['Student Reimbursable (Free)',         fmtUSD(d.studentReimbursableFree)],
            ['Student Reimbursable (Reduced)',      fmtUSD(d.studentReimbursableReduced)],
            ['Student Reimbursable (Paid)',         fmtUSD(d.studentReimbursablePaid)],
            ['Total Student Meal Reimbursement',    fmtUSD(d.totalStudentMealReimbursement)],
            ['Adult',                               fmtUSD(d.adult)],
            ['Total Meals',                         fmtUSD(d.totalMeals)],
          ],
        },
        {
          type: 'table' as const, title: 'A la Carte (ALC)', headers: ['Category', 'Revenue'],
          grandTotalRows: [6],
          unbanded: true,
          rows: [
            ['Student Breakfast Items',  fmtUSD(d.studentBreakfastItemsAlaCarte)],
            ['Student Lunch Items',      fmtUSD(d.studentLunchItemsAlaCarte)],
            ['Student Snack Items',      fmtUSD(d.studentSnackItemsAlaCarte)],
            ['Student Supper Items',     fmtUSD(d.studentSupperItemsAlaCarte)],
            ['Student (Second Meal)',    fmtUSD(d.studentSecondMeal)],
            ['Adult Items',              fmtUSD(d.adultItems)],
            ['Total A La Carte',         fmtUSD(d.totalAlaCarte)],
          ],
        },
        {
          type: 'table' as const, title: 'Other', headers: ['Category', 'Revenue'],
          grandTotalRows: [2],
          unbanded: true,
          rows: [
            ['Tax',               fmtUSD(d.tax)],
            ['Additional Income', fmtUSD(d.additionalIncome)],
            ['Total Other',       fmtUSD(d.totalOther)],
          ],
        },
      ],
    };
  }

  toCSVData(ctx: ExportContext): ICSVData[] {
    const d = ctx.rawData as RevenuePayload;
    const base = `${ctx.siteName}_${new Date().toISOString().split('T')[0]}`;
    return [
      {
        label: 'Meals (.csv)',
        fileName: `Revenue_Meals_${base}.csv`,
        headers: ['Category', 'Revenue'],
        rows: [
          ['Student Meal Sales (Free)',          fmtUSD(d.studentFree)],
          ['Student Meal Sales (Reduced)',        fmtUSD(d.studentReduced)],
          ['Student Meal Sales (Paid)',           fmtUSD(d.studentPaid)],
          ['Total Student Meal Sales',            fmtUSD(d.totalStudentMealSales)],
          ['Student Reimbursable (Free)',         fmtUSD(d.studentReimbursableFree)],
          ['Student Reimbursable (Reduced)',      fmtUSD(d.studentReimbursableReduced)],
          ['Student Reimbursable (Paid)',         fmtUSD(d.studentReimbursablePaid)],
          ['Total Student Meal Reimbursement',    fmtUSD(d.totalStudentMealReimbursement)],
          ['Adult',                               fmtUSD(d.adult)],
          ['Total Meals',                         fmtUSD(d.totalMeals)],
        ],
      },
      {
        label: 'A la Carte (.csv)',
        fileName: `Revenue_ALC_${base}.csv`,
        headers: ['Category', 'Revenue'],
        rows: [
          ['Student Breakfast Items',  fmtUSD(d.studentBreakfastItemsAlaCarte)],
          ['Student Lunch Items',      fmtUSD(d.studentLunchItemsAlaCarte)],
          ['Student Snack Items',      fmtUSD(d.studentSnackItemsAlaCarte)],
          ['Student Supper Items',     fmtUSD(d.studentSupperItemsAlaCarte)],
          ['Student (Second Meal)',    fmtUSD(d.studentSecondMeal)],
          ['Adult Items',              fmtUSD(d.adultItems)],
          ['Total A La Carte',         fmtUSD(d.totalAlaCarte)],
        ],
      },
      {
        label: 'Other (.csv)',
        fileName: `Revenue_Other_${base}.csv`,
        headers: ['Category', 'Revenue'],
        rows: [
          ['Tax',               fmtUSD(d.tax)],
          ['Additional Income', fmtUSD(d.additionalIncome)],
          ['Total Other',       fmtUSD(d.totalOther)],
        ],
      },
    ];
  }
}
