import { BENCHMARKS_STATUS } from "../../constants/kpiConstants";
import { EcoDisadvantage, EcoDisSchoolEligibility } from "../../types";
import { resolveBenchmarkStatusId } from "../benchmarkStatusColor";

const toNumber = (value: number | string | undefined): number => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const parsed = Number(String(value ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
};

/**
 * Returns the payload only when it is a real Eco Dis summary object. An empty payload
 * (`PayLoad: []`), an exception body or an object without enrollment is "no data" —
 * never a summary of zeros.
 */
export function toEcoDisSummary(payload: unknown): EcoDisadvantage | undefined {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return undefined;
  if ("exceptionMessage" in payload) return undefined;
  if ((payload as Partial<EcoDisadvantage>).totalEnrollment == null) return undefined;
  return payload as EcoDisadvantage;
}

/**
 * The Eco Dis benchmark verdict, shared by the Overview header and the selected-school
 * row so both always agree. The backend owns the verdict via `benchmarkStatusId`.
 */
export function resolveEcoDisBenchmarkStatus(
  ecoDis: Pick<EcoDisadvantage, "benchmark" | "benchmarkStatusId"> | undefined,
): number {
  // A zero benchmark is real; only a missing one is not configured.
  if (ecoDis?.benchmark == null) return BENCHMARKS_STATUS.NOT_CONFIGURED;
  return resolveBenchmarkStatusId(ecoDis.benchmarkStatusId);
}

/**
 * Builds the selected school's Eligibility by School row from the PE single-site
 * (`EcoDis/Site/{siteId}`) response, so PE needs no second request for the table.
 * That endpoint has no `isNeedsAttention`; it is left undefined (the Needs Attention
 * filter is only offered in the district view).
 */
export function mapEcoDisSummaryToSchoolRow(
  summary: EcoDisadvantage | undefined,
  siteId: number,
  siteName?: string,
): EcoDisSchoolEligibility | undefined {
  if (!summary) return undefined;

  return {
    siteId: summary.siteId ?? siteId,
    siteName: summary.siteName ?? siteName ?? "",
    freeEligible: summary.freeEligible,
    reducedEligible: summary.reducedEligible,
    paid: summary.paid,
    totalEnrollment: summary.totalEnrollment,
    totalFreeReduced: summary.totalFreeReduced,
    freeEligiblePercentage: summary.freeEligiblePercentage,
    reducedEligiblePercentage: summary.reducedEligiblePercentage,
    paidPercentage: summary.paidPercentage,
    totalEnrollmentPercentage: summary.totalEnrollmentPercentage,
    ecoDisPercentage: summary.ecoDisPercentage,
    ecoDisPercentageByDecimal: summary.ecoDisPercentageByDecimal,
    benchmark: summary.benchmark,
    differencePercentage: summary.differencePercentage,
    benchmarkStatusId: resolveEcoDisBenchmarkStatus(summary),
    isNeedsAttention: summary.isNeedsAttention,
  };
}

/**
 * Builds the selected-school Eco Dis summary (Overview + Eligibility Summary) from the
 * single row the SchoolEligibility/MultiSelect endpoint returns for that school.
 *
 * Every field is copied from the API row — nothing is recalculated. Status fields
 * (`benchmarkStatusId`, `isNeedsAttention`) are carried as-is.
 */
export function mapEcoDisSchoolRowToSummary(
  row: EcoDisSchoolEligibility | undefined,
): EcoDisadvantage | undefined {
  if (!row) return undefined;

  return {
    siteId: row.siteId,
    siteName: row.siteName,
    freeEligible: row.freeEligible,
    reducedEligible: row.reducedEligible,
    paid: row.paid,
    totalEnrollment: row.totalEnrollment,
    totalFreeReduced: row.totalFreeReduced,
    benchmark: row.benchmark,
    ecoDisPercentage: row.ecoDisPercentage ?? 0,
    freeEligiblePercentage: row.freeEligiblePercentage ?? 0,
    reducedEligiblePercentage: row.reducedEligiblePercentage ?? 0,
    paidPercentage: row.paidPercentage ?? 0,
    totalEnrollmentPercentage: row.totalEnrollmentPercentage ?? 100,
    // Same fallback the Eco Dis export adapter uses when the decimal field is absent.
    ecoDisPercentageByDecimal: Number(
      row.ecoDisPercentageByDecimal ?? row.ecoDisPercentage ?? 0,
    ),
    benchmarkStatusId: row.benchmarkStatusId,
    differencePercentage: row.differencePercentage,
    isNeedsAttention: row.isNeedsAttention,
  };
}

/** Picks the selected school's row out of a MultiSelect response. */
export function findEcoDisSchoolRow(
  rows: EcoDisSchoolEligibility[] | undefined,
  siteId: number,
): EcoDisSchoolEligibility | undefined {
  if (!rows?.length) return undefined;
  return rows.find((r) => r.siteId === siteId) ?? (rows.length === 1 ? rows[0] : undefined);
}
