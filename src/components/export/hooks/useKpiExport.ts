import { useState, useCallback } from 'react';
import type { ICSVData, ExportStatus, IPDFAboutParagraph } from '../contracts/ExportContracts';
import { KpiExportAdapterRegistry } from '../adapters/KpiExportAdapterRegistry';
import { CSVExportStrategy } from '../strategies/CSVExportStrategy';
import { PDFExportStrategy } from '../strategies/PDFExportStrategy';
import { useStore } from '../../../store/useStore';
import { useInsightsColors } from '../../../contexts/InsightsDisplayPreferencesContext';

export interface KpiExportContextInput {
  kpiName: string;
  kpiValue: string;
  benchmark: string;
  status: ExportStatus;
  dateRange: string;
  siteName: string;
  /** Unformatted actual value — lets adapters recompute differences at full precision. */
  actualRaw?: number;
  /** Unformatted benchmark value — pairs with actualRaw. */
  benchmarkRaw?: number;
  /** Whether a benchmark was returned (0 counts) — benchmarkRaw is already defaulted to a number. */
  hasBenchmark?: boolean;
  /** "About This Metric" copy — the stripped kpi.benchmarkDescription, optionally followed
   *  by the drawer's extra explanatory paragraphs. */
  aboutMetric?: string | IPDFAboutParagraph[];
  /** True when viewing a single school — adapters should suppress district-aggregate/total rows */
  isSingleSite?: boolean;
}

export function useKpiExport(ctxInput: KpiExportContextInput) {
  const [isExportingPDF, setIsExportingPDF] = useState(false);
  const [exportingCSVIndex, setExportingCSVIndex] = useState<number | null>(null);
  const user = useStore((state) => state.user);
  const { favorable, unfavorable, neutral } = useInsightsColors();

  const adapter = KpiExportAdapterRegistry.get(ctxInput.kpiName);

  const exportPDF = useCallback(async (rawData: unknown) => {
    if (!adapter || !rawData) return;
    setIsExportingPDF(true);
    try {
      const pdfData = adapter.toPDFData({ ...ctxInput, rawData });
      // Inject "About This Metric" from context — adapters don't own this field
      if (ctxInput.aboutMetric) pdfData.aboutMetric = ctxInput.aboutMetric;
      // Inject the current user's display name for the PDF footer.
      // first_name can be the literal string "undefined" when the API field is missing — guard against it.
      if (user) {
        const displayName =
          (user.first_name && user.first_name !== 'undefined' ? user.first_name : '') ||
          user.name?.split(' ')[0] ||
          user.email?.split('@')[0];
        if (displayName) pdfData.generatedBy = displayName;
      }
      // Inject the applied performance colours — the PDF renders outside the React tree
      pdfData.statusColors = { favorable, unfavorable, neutral };
      await PDFExportStrategy.execute(pdfData);
    } catch (err) {
      console.error('[ExportPDF] failed:', err);
    } finally {
      setIsExportingPDF(false);
    }
  }, [adapter, ctxInput, favorable, unfavorable, neutral]);

  const exportCSV = useCallback((csv: ICSVData, index: number) => {
    setExportingCSVIndex(index);
    try {
      CSVExportStrategy.execute(csv);
    } catch (err) {
      console.error('[ExportCSV] failed:', err);
    } finally {
      setExportingCSVIndex(null);
    }
  }, []);

  const getCSVOptions = useCallback((rawData: unknown): ICSVData[] => {
    if (!adapter || !rawData) return [];
    try {
      return adapter.toCSVData({ ...ctxInput, rawData });
    } catch {
      return [];
    }
  }, [adapter, ctxInput]);

  return {
    isExportingPDF,
    exportingCSVIndex,
    isExporting: isExportingPDF || exportingCSVIndex !== null,
    exportPDF,
    exportCSV,
    getCSVOptions,
  };
}
