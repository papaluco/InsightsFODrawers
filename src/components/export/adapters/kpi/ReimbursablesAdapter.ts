import type { IKpiExportAdapter } from "../IKpiExportAdapter";
import type {
  ExportContext,
  ICSVData,
  IPDFKpiData,
} from "../../contracts/ExportContracts";
import type { BaseReimbursables } from "../../../../types";
import { fmtPct, fmtUSD } from "../formatters";
import { getExportStatus } from "../../../../utility/benchmarkStatusColor";
import { formatSignedDifference } from "../../../../utility/kpiDifference";

export class ReimbursablesAdapter implements IKpiExportAdapter {
  toPDFData(ctx: ExportContext): IPDFKpiData {
    const d = ctx.rawData as BaseReimbursables;
    // Same resolution as ReimbursablesDetails: sign from the number, colour from the status
    const status = getExportStatus(d.benchmarkStatusId);

    return {
      kpiName: "Reimbursement",
      kpiValue: fmtUSD(d.totalStudentReimbursable),
      benchmark: fmtUSD(d.benchmark),
      status,
      dateRange: ctx.dateRange,
      siteName: ctx.siteName,
      generatedAt: new Date().toISOString(),
      hideTopSummary: true,
      sections: [
        {
          type: "grid" as const,
          title: "Reimbursement Overview",
          columns: 3,
          showSeparators: true,
          items: [
            {
              label: "Actual Reimbursement",
              value: fmtUSD(d.totalStudentReimbursable),
              status,
            },
            { label: "Expected Reimbursement", value: fmtUSD(d.benchmark) },
            {
              label: "DIFFERENCE",
              value: formatSignedDifference(d.reimbursablesDifference, fmtUSD),
              subValue: `(${formatSignedDifference(d.reimbursablesDifferencePercentage, fmtPct)})`,
              status,
            },
          ],
        },

        {
          type: "table" as const,
          title: "Reimbursement Breakdown",
          headers: ["Category", "Reimbursement Amount"],
          highlightRows: [3],
          unbanded: true,
          rows: [
            ["Free", fmtUSD(d.studentReimbursableFree)],
            ["Reduced", fmtUSD(d.studentReimbursableReduced)],
            ["Paid", fmtUSD(d.studentReimbursablePaid)],
            ["Total Reimbursement", fmtUSD(d.totalStudentReimbursable)],
          ],
        },
      ],
    };
  }

  toCSVData(ctx: ExportContext): ICSVData[] {
    const d = ctx.rawData as BaseReimbursables;
    const base = `${ctx.siteName}_${new Date().toISOString().split("T")[0]}`;
    return [
      {
        label: "Reimbursement (.csv)",
        fileName: `Reimbursement_${base}.csv`,
        headers: ["Category", "Reimbursement Amount"],
        rows: [
          ["Free", fmtUSD(d.studentReimbursableFree)],
          ["Reduced", fmtUSD(d.studentReimbursableReduced)],
          ["Paid", fmtUSD(d.studentReimbursablePaid)],
          ["Total Reimbursement", fmtUSD(d.totalStudentReimbursable)],
        ],
      },
    ];
  }
}
