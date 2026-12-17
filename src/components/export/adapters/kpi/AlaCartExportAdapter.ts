import type { IKpiExportAdapter } from '../IKpiExportAdapter';
import type { ExportContext, ICSVData, IPDFKpiData } from '../../contracts/ExportContracts';
import type { BaseAlaCarte } from '../../../../types';
import { fmtPct, fmtUSD } from '../formatters';
import { getExportStatus } from '../../../../utility/benchmarkStatusColor';
import { formatSignedDifference } from '../../../../utility/kpiDifference';

export class AlaCartExportAdapter implements IKpiExportAdapter {

  toPDFData(ctx: ExportContext): IPDFKpiData {
    const d = ctx.rawData as BaseAlaCarte;
    // Same resolution as AlaCarteDetails: sign from the number, colour from the status
    const status = getExportStatus(d.benchmarkStatusId);

    return {
      kpiName: 'A La Carte',
      kpiValue: fmtUSD(d.totalAlaCarte),
      benchmark: fmtUSD(d.benchmark),
      status,
      dateRange: ctx.dateRange,
      siteName: ctx.siteName,
      generatedAt: new Date().toISOString(),
      hideTopSummary: true,
      sections: [
        {
          type: 'grid' as const,
          title: 'A La Carte Overview',
          columns: 3,
          showSeparators: true,
          items: [
            { label: 'Actual A La Carte',   value: fmtUSD(d.totalAlaCarte), status },
            { label: 'Expected A La Carte', value: fmtUSD(d.benchmark) },
            { label: 'DIFFERENCE', value: formatSignedDifference(d.alaCarteDifference, fmtUSD), subValue: `(${formatSignedDifference(d.alaCarteDifferencePercentage, fmtPct)})`, status },
          ],
        },

        {
          type: 'table' as const, title: 'A La Carte (ALC)', headers: ['Meal Type', 'A La Carte Sales'],
          highlightRows: [6],
          unbanded: true,
          rows: [
            ['Breakfast Items',  fmtUSD(d.studentBreakfastItemsAlaCarte)],
            ['Lunch Items',      fmtUSD(d.studentLunchItemsAlaCarte)],
            ['Snack Items',      fmtUSD(d.studentSnackItemsAlaCarte)],
            ['Supper Items',     fmtUSD(d.studentSupperItemsAlaCarte)],
            ['Second Meal',    fmtUSD(d.studentSecondMeal)],
            ['Adult Items',              fmtUSD(d.adultItems)],
            ['Total A La Carte',         fmtUSD(d.totalAlaCarte)],
          ],
        },
        
      ],
    };
  }

  toCSVData(ctx: ExportContext): ICSVData[] {
    const d = ctx.rawData as BaseAlaCarte;
    const base = `${ctx.siteName}_${new Date().toISOString().split('T')[0]}`;
    return [

      {
        label: 'A La Carte (.csv)',
        fileName: `AlaCarte_${base}.csv`,
        headers: ['Meal Type', 'A La Carte Sales'],
        rows: [
          ['Breakfast Items',  fmtUSD(d.studentBreakfastItemsAlaCarte)],
          ['Lunch Items',      fmtUSD(d.studentLunchItemsAlaCarte)],
          ['Snack Items',      fmtUSD(d.studentSnackItemsAlaCarte)],
          ['Supper Items',     fmtUSD(d.studentSupperItemsAlaCarte)],
          ['Second Meal',    fmtUSD(d.studentSecondMeal)],
          ['Adult Items',              fmtUSD(d.adultItems)],
          ['Total A La Carte',         fmtUSD(d.totalAlaCarte)],
        ],
      },
      
    ];
  }
}
