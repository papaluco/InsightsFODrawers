import {
  Document,
  Font,
  Page,
  Text,
  View,
  StyleSheet,
} from '@react-pdf/renderer';
import type { Style } from '@react-pdf/types';
import { createContext, useContext } from 'react';

import RobotoRegular from '../../../assets/fonts/Roboto-Regular.ttf';
import RobotoMedium from '../../../assets/fonts/Roboto-Medium.ttf';
import RobotoBold from '../../../assets/fonts/Roboto-Bold.ttf';

// The drawer inherits Tailwind's default sans stack (system-ui / Segoe UI / Roboto).
// @react-pdf only ships Helvetica, so Roboto — the redistributable family from that same
// stack — is embedded here to keep PDF typography identical to the screen.
const FONT = 'Roboto';

/**
 * Register the embedded faces.
 *
 * Exported and re-invoked before every export: @react-pdf caches a glyph subset per
 * registered face, and reuses it across renders in the same page session. The second
 * PDF then references glyphs the cached subset never embedded, which drops characters
 * (decimal points, digits) from the output. Re-registering rebuilds the subset per run.
 */
export function registerPdfFonts(): void {
  // Drop only our family — Font.clear() would also wipe the built-in standard fonts.
  delete (Font as unknown as { fontFamilies: Record<string, unknown> }).fontFamilies[FONT];
  Font.register({
    family: FONT,
    fonts: [
      { src: RobotoRegular, fontWeight: 400 },
      { src: RobotoMedium,  fontWeight: 500 },
      { src: RobotoBold,    fontWeight: 700 },
    ],
  });
}

registerPdfFonts();

// Disable automatic hyphenation so long words wrap at space boundaries, not mid-word
Font.registerHyphenationCallback((word) => [word]);
import type {
  IPDFKpiData,
  IPDFSection,
  IPDFSummarySection,
  IPDFTableSection,
  IPDFGridSection,
  IPDFAboutParagraph,
  IPDFTextPart,
  ExportStatus,
  IPDFStatusColors,
} from '../contracts/ExportContracts';
import { overrideColor } from '../../../lib/semanticColorResolver';

// ─── Colours ─────────────────────────────────────────────────────────────────

const C = {
  brand:     '#4F46E5',
  good:      '#16a34a',
  bad:       '#DC2626',
  neutral:   '#4B5563', // gray-600 — the UI's default neutral text shade
  headerBg:  '#F3F4F6',
  border:    '#E5E7EB',
  textDark:  '#111827',
  textHeading: '#374151',
  textMuted: '#6B7280',
  white:     '#FFFFFF',
  rowAlt:    '#F9FAFB',
  // Tailwind gray-100 — the tint bg-gray-100 gives a grand-total row on screen. A step
  // darker than the gray-50 subtotal; bold text carries the rest of the emphasis, so the
  // row keeps the same 1px divider as its neighbours rather than a heavier rule.
  grandTotalBg: '#F3F4F6',
  noData:      '#6F7177',
  tableText:   '#1F2937',
  cardBg:      '#F9FAFB',
  cardBorder:  '#D1D5DB',
  separator:   '#9CA3AF',
  textBody:    '#4B5563',
};

type StatusColorFn = (s?: ExportStatus) => string;

const makeStatusColor = (good: string, bad: string, neutral: string): StatusColorFn => (s) => {
  if (s === 'good') return good;
  if (s === 'bad')  return bad;
  if (s === 'noBenchmark') return neutral;
  return C.textDark;
};

// Applied display-preference colours, provided once by KpiPDFDocument so every section
// resolves 'good' / 'bad' the same way. Default-scheme colours keep the production hex
// (overrideColor), mirroring the UI's buildSemanticTextVars.
const StatusColorContext = createContext<StatusColorFn>(makeStatusColor(C.good, C.bad, C.neutral));
const useStatusColor = () => useContext(StatusColorContext);

const resolveStatusColors = (colors?: IPDFStatusColors): StatusColorFn =>
  makeStatusColor(
    overrideColor(colors?.favorable, 'favorable') ?? C.good,
    overrideColor(colors?.unfavorable, 'unfavorable') ?? C.bad,
    overrideColor(colors?.neutral, 'neutral') ?? C.neutral,
  );

// ─── Styles ───────────────────────────────────────────────────────────────────

/** Table cell font sizes, shared with CellLine so a qualifier scales off its own line.
 *  The `compact` variants keep wide tables (MPLH) from colliding column to column. */
const FS = { cell: 8, cellSub: 7, cellCompact: 6.5, cellSubCompact: 5.5 } as const;

const s = StyleSheet.create({
  page:          { fontFamily: FONT, fontSize: 9, color: C.textDark, paddingTop: 32, paddingHorizontal: 40, paddingBottom: 60, backgroundColor: C.white },
  // header
  headerRow:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, paddingBottom: 10, borderBottom: `1 solid ${C.border}` },
  kpiName:       { fontSize: 16, fontFamily: FONT, fontWeight: 700, color: C.brand },
  siteLine:      { fontSize: 9, color: C.textMuted, marginTop: 2 },
  dateRange:     { fontSize: 8, color: C.textMuted, textAlign: 'right' },
  // top KPI summary bar (Actual / Benchmark / Status)
  topBar:        { flexDirection: 'row', gap: 8, marginBottom: 14 },
  topBox:        { flex: 1, backgroundColor: C.headerBg, borderRadius: 4, padding: '8 10', border: `1 solid ${C.border}` },
  topLabel:      { fontSize: 8, color: C.textMuted, marginBottom: 3, fontFamily: FONT, fontWeight: 500, textTransform: 'uppercase', letterSpacing: 0.4 },
  topVal:        { fontSize: 12, fontFamily: FONT, fontWeight: 700 },
  topSubValue:   { fontSize: 8, color: C.textMuted, marginTop: 2 },
  // section title and optional subtitle
  sectionTitle:    { fontSize: 10, fontFamily: FONT, fontWeight: 700, color: C.textHeading, marginBottom: 4, marginTop: 12 },
  sectionSubtitle: { fontSize: 8, color: C.textMuted, marginBottom: 6 },
  // Mirrors AnalyticsTable's titleNote span: smaller, regular weight, muted
  sectionTitleNote: { fontSize: 8, fontWeight: 400, color: C.textMuted },
  tableFootnote:   { fontSize: 7, color: C.textMuted, marginTop: 4, paddingHorizontal: 4 },
  // About This Metric
  aboutBox:        { backgroundColor: C.headerBg, borderRadius: 4, padding: '10 12', border: `1 solid ${C.border}` },
  // Sits above the box like every other section title, not inside it
  aboutTitle:      { fontSize: 10, fontFamily: FONT, fontWeight: 700, color: C.textHeading, marginTop: 14, marginBottom: 4 },
  aboutText:       { fontSize: 8, color: C.textMuted, lineHeight: 1.5 },
  // Paragraphs after the first get breathing room, mirroring space-y-4 in the drawer
  aboutParagraph:  { fontSize: 8, color: C.textMuted, lineHeight: 1.5, marginTop: 6 },
  // summary list (label → value rows)
  itemRow:       { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottom: `1 solid ${C.border}` },
  itemLabel:     { color: C.textMuted, flex: 1 },
  itemValue:     { fontFamily: FONT, fontWeight: 700, textAlign: 'right' },
  // grid card layout (mirrors MetricsGrid — light grey background matches the UI)
  gridRow:       { flexDirection: 'row', gap: 8, marginBottom: 8 },
  gridCard:      { flex: 1, backgroundColor: C.cardBg, border: `1 solid ${C.cardBorder}`, borderRadius: 6, padding: '9 12', alignItems: 'center' },
  gridLabel:     { fontSize: 8, color: C.textMuted, fontFamily: FONT, fontWeight: 500, textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 2, textAlign: 'center' },
  gridValue:     { fontSize: 13, fontFamily: FONT, fontWeight: 700, textAlign: 'center' },
  gridSubValue:  { fontSize: 8, color: C.textMuted, marginTop: 2, textAlign: 'center' },
  gridSep:       { fontSize: 9, fontFamily: FONT, fontWeight: 700, color: C.separator, paddingHorizontal: 4 },
  gridSubtitle:  { fontSize: 8.5, color: C.textBody, marginTop: 6, lineHeight: 1.4 },
  // table
  // Headers bottom-align so a wrapped two-line label sits flush with single-line neighbours
  // Mirrors AnalyticsTable's wrapper: a rounded 1px border around header + body
  tableWrap:     { border: `1 solid ${C.border}`, borderRadius: 4 },
  tableHeader:   { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: C.headerBg, padding: '5 4' },
  // Mirrors divide-y on the UI tbody — every row but the first gets a top rule
  tableDivider:  { borderTop: `1 solid ${C.border}` },
  tableRow:      { flexDirection: 'row', padding: '4 4' },
  tableRowAlt:   { flexDirection: 'row', padding: '4 4', backgroundColor: C.rowAlt },
  // paddingHorizontal keeps wrapped text in narrow columns from touching the neighbouring cell
  tableCell:     { flex: 1, fontSize: FS.cell, color: C.tableText, paddingHorizontal: 4 },
  // second line of a stacked cell (e.g. count over percentage) — mirrors the two-line UI cell
  tableCellSub:  { fontSize: FS.cellSub },
  // Compact variants: smaller type and tighter gutters so 11 columns fit the page width
  tableCellCompact:     { flex: 1, fontSize: FS.cellCompact, color: C.tableText, paddingHorizontal: 3 },
  tableCellSubCompact:  { fontSize: FS.cellSubCompact },
  tableRowCompact:      { flexDirection: 'row', padding: '3 2' },
  tableRowAltCompact:   { flexDirection: 'row', padding: '3 2', backgroundColor: C.rowAlt },
  tableHeaderCompact:   { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: C.headerBg, padding: '4 2' },
  tableCellHeadCompact: { flex: 1, fontSize: FS.cellCompact, fontFamily: FONT, fontWeight: 500, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 0, paddingHorizontal: 3, lineHeight: 1.15 },
  // Mirrors TableNoData: centred, untinted
  tableNoData:     { width: '100%', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 12 },
  tableNoDataText: { fontSize: 8, color: C.noData },
  tableCellHead: { flex: 1, fontSize: 8, fontFamily: FONT, fontWeight: 500, color: C.textMuted, textTransform: 'uppercase', letterSpacing: 0.4, paddingHorizontal: 4, lineHeight: 1.2 },
  // footer
  footer:        { position: 'absolute', bottom: 24, left: 40, right: 40, flexDirection: 'row', justifyContent: 'space-between', borderTop: `1 solid ${C.border}`, paddingTop: 6 },
  footerText:    { fontSize: 7, color: C.textMuted },
});

// ─── Table cell text ──────────────────────────────────────────────────────────

/** Ratio of Tailwind's text-xs to text-sm — the qualifier-to-figure ratio in the UI cell. */
const QUALIFIER_SCALE = 12 / 14;

/** Roughly two stacked table rows — the space a title or header needs below it to be
 *  worth keeping on the current page rather than breaking with its table. */
const ROW_PRESENCE_AHEAD = 56;

/**
 * One line of a table cell. A tab marks a trailing qualifier — "12.50%\tof Planned" —
 * which prints smaller and muted next to the figure, mirroring the `text-xs` span the
 * UI puts after the percentage.
 */
function CellLine({ text, fontSize }: { text: string; fontSize: number }) {
  const [figure, ...qualifier] = text.split('\t');
  if (qualifier.length === 0) return <>{figure}</>;
  return (
    <>
      {/* The figure carries the emphasis the smaller muted qualifier gives it on screen. */}
      <Text style={{ fontFamily: FONT, fontWeight: 700, fontSize }}>{figure}</Text>
      <Text style={{ fontSize: fontSize * QUALIFIER_SCALE, color: C.textMuted, fontWeight: 400 }}>
        {' '}{qualifier.join(' ')}
      </Text>
    </>
  );
}

// ─── Shared card ──────────────────────────────────────────────────────────────

/**
 * The print twin of common/KpiSummaryCard — TITLE / value / (sub text) in a bordered
 * box. Content is top-aligned so a card without a sub value leaves the gap at the
 * bottom instead of drifting up, keeping every title and value level across a row.
 * `variant` picks the two shells in use: the centred grid card and the left-aligned
 * top summary box.
 */
function PdfSummaryCard({
  title,
  value,
  subValue,
  subValueParts,
  status,
  variant = 'grid',
  valueStyle,
  style,
}: {
  title: string;
  value: string;
  subValue?: string;
  subValueParts?: IPDFTextPart[];
  status?: ExportStatus;
  variant?: 'grid' | 'top';
  valueStyle?: Style;
  style?: Style;
}) {
  const isTop = variant === 'top';
  const statusColor = useStatusColor();
  return (
    <View style={[isTop ? s.topBox : s.gridCard, style ?? {}]}>
      <Text style={isTop ? s.topLabel : s.gridLabel}>{title}</Text>
      <Text style={[isTop ? s.topVal : s.gridValue, { color: statusColor(status) }, valueStyle ?? {}]}>
        {value}
      </Text>
      {subValueParts ? (
        <Text style={isTop ? s.topSubValue : s.gridSubValue}>
          {subValueParts.map((part, i) => (
            <Text key={i} style={part.status ? { color: statusColor(part.status) } : {}}>{part.text}</Text>
          ))}
        </Text>
      ) : subValue ? <Text style={isTop ? s.topSubValue : s.gridSubValue}>{subValue}</Text> : null}
    </View>
  );
}

// ─── Section renderers ────────────────────────────────────────────────────────

// Plain-language summary under a grid — shared by both grid layouts
function GridSubtitle({ section }: { section: IPDFGridSection }) {
  const statusColor = useStatusColor();
  if (section.subtitleParts) {
    return (
      <Text style={s.gridSubtitle}>
        {section.subtitleParts.map((part, i) => (
          <Text key={i} style={[
            part.bold   ? { fontFamily: FONT, fontWeight: 700 } : {},
            part.status ? { color: statusColor(part.status) } : {},
          ]}>
            {part.text}
          </Text>
        ))}
      </Text>
    );
  }
  if (section.subtitle) {
    return <Text style={s.gridSubtitle}>{section.subtitle}</Text>;
  }
  return null;
}

// Mirrors MetricsGrid — items displayed as cards in rows of N columns
function GridSection({ section }: { section: IPDFGridSection }) {
  const cols = section.columns ?? 3;

  if (section.showSeparators) {
    // Mirrors KpiOverviewPanel: [Card] vs [Card] = [Card]
    const sepLabels = section.separatorLabels ?? ['vs', '='];
    return (
      <View>
        <Text style={s.sectionTitle}>{section.title}</Text>
        {/* Stretch, not center, so a card with a wrapped label matches its neighbours'
            height — the same equal-height row MetricsGrid produces. */}
        <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
          {section.items.map((item, ci) => (
            <View key={ci} style={{ flexDirection: 'row', alignItems: 'stretch', flex: 1 }}>
              <PdfSummaryCard
                title={item.label}
                value={item.value}
                subValue={item.subValue}
                subValueParts={item.subValueParts}
                status={item.status}
                style={{ flex: 1 }}
              />
              {ci < sepLabels.length && (
                <Text style={[s.gridSep, { alignSelf: 'center' }]}>{sepLabels[ci]}</Text>
              )}
            </View>
          ))}
        </View>
        <GridSubtitle section={section} />
      </View>
    );
  }

  const rows: (typeof section.items)[] = [];
  for (let i = 0; i < section.items.length; i += cols) {
    rows.push(section.items.slice(i, i + cols));
  }

  return (
    <View>
      <Text style={s.sectionTitle}>{section.title}</Text>
      {rows.map((row, ri) => (
        <View key={ri} style={s.gridRow}>
          {row.map((item, ci) => (
            <PdfSummaryCard
              key={ci}
              title={item.label}
              value={item.value}
              subValue={item.subValue}
              subValueParts={item.subValueParts}
              status={item.status}
            />
          ))}
          {row.length < cols && Array.from({ length: cols - row.length }).map((_, i) => (
            <View key={`sp${i}`} style={[s.gridCard, { opacity: 0 }]} />
          ))}
        </View>
      ))}
      <GridSubtitle section={section} />
    </View>
  );
}

// Mirrors key-value summary lists
function SummarySection({ section }: { section: IPDFSummarySection }) {
  const statusColor = useStatusColor();
  return (
    <View>
      <Text style={s.sectionTitle}>{section.title}</Text>
      {section.items.map((item, i) => (
        <View key={i} style={s.itemRow}>
          <Text style={s.itemLabel}>{item.label}</Text>
          <Text style={[s.itemValue, { color: statusColor(item.status) }]}>{item.value}</Text>
        </View>
      ))}
    </View>
  );
}

// Returns true when a cell value looks like a number, currency, or percentage —
// used to auto-detect which columns should be right-aligned (matching web UI).
function isNumericCell(v: string | number | null): boolean {
  if (v === null) return false;
  const s = String(v).trim();
  if (s === '' || s === '—') return false;
  return (
    /^[+-]?\d/.test(s)   ||   // starts with digit or signed digit (123, -77 Case, +1.85%, 284.5 Bag)
    /^\$/.test(s)        ||   // positive currency: $1,234.56
    /^\(\$/.test(s)           // negative currency in parens: ($46,200.00)
  );
}

// Mirrors AnalyticsTable
function TableSection({ section }: { section: IPDFTableSection }) {
  const statusColor = useStatusColor();
  // Per-column alignment: use explicit override if provided, otherwise auto-detect.
  // Auto-detection right-aligns columns where the majority of non-empty values look numeric.
  const colAligns: ('left' | 'right' | 'center')[] = section.headers.map((_, ci) => {
    if (section.columnAligns?.[ci]) return section.columnAligns[ci];
    if (ci === 0) return 'left'; // first column is always the label/name column
    const vals = section.rows.map(r => r[ci] ?? null);
    const nonEmpty = vals.filter(v => v !== null && String(v).trim() !== '' && String(v) !== '—');
    if (nonEmpty.length === 0) return 'left';
    const numericCount = nonEmpty.filter(isNumericCell).length;
    return numericCount / nonEmpty.length >= 0.5 ? 'right' : 'left';
  });

  const colFlex = (i: number) => section.columnFlexes?.[i] ?? (i === 0 ? 2 : 1);

  // A compact table swaps in the smaller type scale and tighter gutters
  const tight = !!section.compact;
  const st = {
    header:   tight ? s.tableHeaderCompact   : s.tableHeader,
    headCell: tight ? s.tableCellHeadCompact : s.tableCellHead,
    row:      tight ? s.tableRowCompact      : s.tableRow,
    rowAlt:   tight ? s.tableRowAltCompact   : s.tableRowAlt,
    cell:     tight ? s.tableCellCompact     : s.tableCell,
    cellSub:  tight ? s.tableCellSubCompact  : s.tableCellSub,
  };
  const fsCell    = tight ? FS.cellCompact    : FS.cell;
  const fsCellSub = tight ? FS.cellSubCompact : FS.cellSub;

  return (
    <View>
      <Text style={s.sectionTitle} minPresenceAhead={ROW_PRESENCE_AHEAD * 2}>
        {section.title}
        {section.titleNote ? (
          <Text style={s.sectionTitleNote}> {section.titleNote}</Text>
        ) : null}
      </Text>
      {section.subtitle && (
        <Text style={s.sectionSubtitle}>{section.subtitle}</Text>
      )}
      <View style={s.tableWrap}>
      {/* Keeps the header off the foot of a page — it breaks with two rows of its table */}
      <View style={st.header} minPresenceAhead={ROW_PRESENCE_AHEAD}>
        {section.headers.map((h, i) => (
          <Text key={i} style={[st.headCell, { flex: colFlex(i), textAlign: colAligns[i] }]}>{h.toUpperCase()}</Text>
        ))}
      </View>
      {section.rows.length === 0 ? (
        // Untinted, like TableNoData in the UI — the empty row keeps the table background
        <View style={s.tableNoData}>
          <Text style={s.tableNoDataText}>No data available</Text>
        </View>
      ) : (
        section.rows.map((row, ri) => {
          const isGrandTotal = section.grandTotalRows?.includes(ri);
          const isHighlighted = isGrandTotal || section.highlightRows?.includes(ri);
          // Unbanded tables mirror the MPLH "Summary by Site Type" shell: every data row
          // sits on the page background, and the Total row gets the lighter gray-50 tint.
          const base = isGrandTotal
            ? [st.row, { backgroundColor: C.grandTotalBg }]
            : isHighlighted
            ? [st.row, { backgroundColor: section.unbanded && section.highlightTint !== 'strong' ? C.cardBg : C.headerBg }]
            : section.unbanded || ri % 2 === 0 ? [st.row] : [st.rowAlt];
          // divide-y: no rule above the first row, the header background already bounds it
          const rowStyle = ri === 0 ? base : [...base, s.tableDivider];
          return (
            // wrap={false}: a row that will not fit the rest of the page moves whole to
            // the next one, instead of splitting its text across the page break
            <View key={ri} style={rowStyle} wrap={false}>
              {row.map((cell, ci) => {
                const cellStatus = section.cellStatuses?.[ri]?.[ci];
                // Semantic status wins; otherwise an accent column gets the brand tint
                const cellColor = cellStatus
                  // 'neutral' means "no semantic colour" — keep the default body grey,
                  // but still outrank accentColumns.
                  ? (cellStatus === 'neutral' ? C.tableText : statusColor(cellStatus))
                  : section.accentColumns?.includes(ci) ? C.brand
                  : section.mutedColumns?.includes(ci) ? C.textMuted
                  : isGrandTotal ? C.textDark
                  : undefined;
                const isBoldCell = isHighlighted || section.boldColumns?.includes(ci);
                // Sub-lines can be coloured independently of the main line (count neutral, percentage coloured)
                const subStatus = section.subCellStatuses?.[ri]?.[ci];
                const subColor = subStatus ? statusColor(subStatus) : cellColor ?? C.textMuted;
                // A cell may carry an embedded newline to render stacked lines (count over percentage)
                const [main, ...rest] = (cell === null ? '—' : String(cell)).split('\n');
                const cellAlign = section.cellAligns?.[ri]?.[ci];
                if (cellAlign === 'headerCenter') {
                  // A zero-height copy of the header sizes the box, so the value centres
                  // under the label itself rather than the whole column
                  return (
                    <View key={ci} style={{ flex: colFlex(ci), paddingHorizontal: st.cell.paddingHorizontal, alignItems: colAligns[ci] === 'left' ? 'flex-start' : colAligns[ci] === 'center' ? 'center' : 'flex-end' }}>
                      <View style={{ alignItems: 'center' }}>
                        <Text style={[st.headCell, { flex: 0, paddingHorizontal: 0, height: 0, opacity: 0 }]}>{section.headers[ci].toUpperCase()}</Text>
                        <Text style={[st.cell, { flex: 0, paddingHorizontal: 0 }, isBoldCell ? { fontFamily: FONT, fontWeight: 700 } : {}, cellColor ? { color: cellColor } : {}]}>
                          <CellLine text={main} fontSize={fsCell} />
                        </Text>
                      </View>
                    </View>
                  );
                }
                return (
                  <Text key={ci} style={[st.cell, { flex: colFlex(ci), textAlign: cellAlign ?? colAligns[ci] },isBoldCell ? { fontFamily: FONT, fontWeight: 700 } : {}, cellColor ? { color: cellColor } : {}]}>
                    <CellLine text={main} fontSize={fsCell} />
                    {rest.map((line, li) => {
                      // A qualifier line ("0%\tof Produced") is a full-size sibling of the
                      // main line on screen, not a smaller sub-line.
                      const isQualifierLine = line.includes('\t');
                      return (
                        <Text key={li} style={[isQualifierLine ? st.cell : st.cellSub, { color: isQualifierLine ? (cellColor ?? C.tableText) : subColor }]}>
                          {'\n'}
                          <CellLine text={line} fontSize={isQualifierLine ? fsCell : fsCellSub} />
                        </Text>
                      );
                    })}
                  </Text>
                );
              })}
            </View>
          );
        })
      )}
      </View>
      {section.footnote && (
        <Text style={s.tableFootnote}>{section.footnote}</Text>
      )}
    </View>
  );
}

// ─── About This Metric ────────────────────────────────────────────────────────

/** Usable text width and height of the A4 page body, derived from `s.page`'s padding. */
const PAGE_TEXT_WIDTH  = 595 - 40 * 2;
const PAGE_TEXT_HEIGHT = 842 - 32 - 60;
/** aboutText: fontSize 8 at lineHeight 1.5, and ~0.5em average glyph advance. */
const ABOUT_LINE_HEIGHT = 12;
const ABOUT_CHARS_PER_LINE = Math.floor(PAGE_TEXT_WIDTH / (8 * 0.5));
/** Title, box padding and borders sitting around the paragraphs. */
const ABOUT_CHROME_HEIGHT = 60;

/**
 * Estimated rendered height of the block. @react-pdf gives no measurement hook before
 * layout, so the paragraph text is metered by character count — enough to tell a block
 * that can never fit one page from the ordinary short one.
 */
function estimateAboutHeight(paras: IPDFAboutParagraph[]): number {
  const lines = paras.reduce((sum, p) => {
    const labelChars = p.label ? p.label.length + 1 : 0;
    // Hanging lines each start a new row beside the label column
    const segments = p.hanging ? p.text.split('\n') : [p.text];
    return sum + segments.reduce((n, seg) =>
      n + Math.max(1, Math.ceil((labelChars + seg.length) / ABOUT_CHARS_PER_LINE)), 0);
  }, 0);
  // Paragraphs after the first carry marginTop: 6
  return ABOUT_CHROME_HEIGHT + lines * ABOUT_LINE_HEIGHT + (paras.length - 1) * 6;
}

/**
 * The closing About panel. It is kept whole — `wrap={false}` pushes it to the next page
 * rather than letting the box split mid-paragraph across the page break. A block too tall
 * for a single page has to wrap, or `wrap={false}` would clip the overflow away.
 */
function AboutMetric({ aboutMetric }: { aboutMetric: string | IPDFAboutParagraph[] }) {
  const paras = typeof aboutMetric === 'string' ? [{ text: aboutMetric }] : aboutMetric;
  const fitsOnePage = estimateAboutHeight(paras) <= PAGE_TEXT_HEIGHT;

  return (
    <View wrap={!fitsOnePage}>
      {/* Keeps the title from being orphaned at the foot of a page when the block wraps */}
      <Text style={s.aboutTitle} minPresenceAhead={ABOUT_LINE_HEIGHT * 3}>About This Metric</Text>
      <View style={s.aboutBox}>
        {paras.map((para, i) => para.hanging && para.label ? (
          <View key={i} style={{ flexDirection: 'row', marginTop: i === 0 ? 0 : 6 }}>
            <Text style={[s.aboutText, { fontFamily: FONT, fontWeight: 700, color: C.textDark, marginRight: 6 }]}>{para.label}</Text>
            <View style={{ flex: 1 }}>
              {para.text.split('\n').map((line, j) => (
                <Text key={j} style={s.aboutText}>{line}</Text>
              ))}
            </View>
          </View>
        ) : (
          <Text key={i} style={i === 0 ? s.aboutText : s.aboutParagraph}>
            {para.label ? (
              <Text style={{ fontFamily: FONT, fontWeight: 700, color: C.textDark }}>{para.label} </Text>
            ) : null}
            {para.text}
          </Text>
        ))}
      </View>
    </View>
  );
}

function renderSection(section: IPDFSection, idx: number) {
  if (section.type === 'grid')    return <GridSection    key={idx} section={section} />;
  if (section.type === 'summary') return <SummarySection key={idx} section={section} />;
  return                                 <TableSection   key={idx} section={section} />;
}

// ─── Document ─────────────────────────────────────────────────────────────────

interface KpiPDFDocumentProps {
  data: IPDFKpiData;
}

export function KpiPDFDocument({ data }: KpiPDFDocumentProps) {
  const generated = new Date(data.generatedAt).toLocaleString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  });
  const byLine = data.generatedBy
    ? `Generated by Workspace Insights for ${data.generatedBy}`
    : 'Generated by Workspace Insights';

  return (
    <StatusColorContext.Provider value={resolveStatusColors(data.statusColors)}>
      <Document>
        <Page size="A4" style={s.page}>
          {/* Header — KPI name + site + date range */}
          <View style={s.headerRow}>
            <View>
              <Text style={s.kpiName}>{data.kpiName}</Text>
              <Text style={s.siteLine}>{data.siteName}</Text>
            </View>
            <Text style={s.dateRange}>{data.dateRange}</Text>
          </View>

          {/* Top summary bar — hidden when the KPI already has a comprehensive overview section */}
          {!data.hideTopSummary && (
            <View style={s.topBar}>
              <PdfSummaryCard variant="top" title="Actual" value={data.kpiValue} status={data.status} />
              <PdfSummaryCard variant="top" title="Benchmark" value={data.benchmark} />
              <PdfSummaryCard
                variant="top"
                title="Status"
                value={data.status === 'good' ? 'On Track' : data.status === 'bad' ? 'Needs Attention' : 'No Benchmark'}
                status={data.status}
                valueStyle={{ fontSize: 10 }}
                style={{ flex: 2 }}
              />
            </View>
          )}

          {/* KPI-specific sections */}
          {data.sections.map(renderSection)}

          {/* About This Metric — mirrors the drawer's description section */}
          {data.aboutMetric && <AboutMetric aboutMetric={data.aboutMetric} />}

          {/* Footer */}
          <View style={s.footer} fixed>
            <Text style={s.footerText}>{byLine}</Text>
            <Text style={s.footerText} render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
            <Text style={s.footerText}>{generated}</Text>
          </View>
        </Page>
      </Document>
    </StatusColorContext.Provider>
  );
}
