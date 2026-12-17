import type { ExportContext, ICSVData, IPDFKpiData } from '../contracts/ExportContracts';

export interface IKpiExportAdapter {
  toPDFData(ctx: ExportContext): IPDFKpiData;
  /** Returns one entry per downloadable table. Empty array = no CSV for this KPI. */
  toCSVData(ctx: ExportContext): ICSVData[];
}
